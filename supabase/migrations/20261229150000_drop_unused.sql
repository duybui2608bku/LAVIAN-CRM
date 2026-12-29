-- Xoá bảng, cột không còn dùng (openspec drop-unused-db).
-- THỨ TỰ: chạy SAU KHI bản code gỡ các cột này đã lên production, vì bản code cũ còn đọc chúng.
-- Trước khi chạy: scripts/db-dump.ps1. Sau khi chạy: supabase/checks/money.sql. Chạy lại được nhiều lần.
--
-- Xoá:
--   bảng appointment_performers, appointment_photos, customer_reminders (0 dòng) + hàm, trigger, policy, cron đi kèm
--   customers.rating (0 khách có giá trị), customers.voucher_code / voucher_date (đã chuyển sang bảng vouchers)
--   clinic_appointments.service_ids (rỗng ở mọi lịch), customer_portrait_entries.message_ref (0 dòng có giá trị)
-- Bucket ba-photos (0 file) xoá tay ở Dashboard → Storage: Supabase không cho xoá bucket bằng SQL.

begin;
set local lock_timeout = '5s';

-- 1. Dừng ngay nếu có dữ liệu phát sinh trong lúc chờ chạy.
do $$
declare
  t text;
  v_has boolean;
begin
  foreach t in array array['appointment_performers', 'appointment_photos', 'customer_reminders'] loop
    if to_regclass('public.' || t) is not null then
      execute format('select exists (select 1 from public.%I)', t) into v_has;
      if v_has then raise exception 'Bảng % đã có dữ liệu, dừng lại', t; end if;
    end if;
  end loop;

  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'customers' and column_name = 'rating') then
    execute 'select exists (select 1 from public.customers where rating is not null)' into v_has;
    if v_has then raise exception 'customers.rating đã có dữ liệu, dừng lại'; end if;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'customers' and column_name = 'voucher_code') then
    execute 'select exists (select 1 from public.customers c where c.voucher_code is not null
      and not exists (select 1 from public.vouchers v where v.code = c.voucher_code and v.customer_id = c.id))' into v_has;
    if v_has then raise exception 'Còn mã voucher ở customers chưa có trong bảng vouchers, dừng lại'; end if;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'clinic_appointments' and column_name = 'service_ids') then
    execute 'select exists (select 1 from public.clinic_appointments where cardinality(service_ids) > 0)' into v_has;
    if v_has then raise exception 'clinic_appointments.service_ids đã có dữ liệu, dừng lại'; end if;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'customer_portrait_entries' and column_name = 'message_ref') then
    execute 'select exists (select 1 from public.customer_portrait_entries where message_ref is not null)' into v_has;
    if v_has then raise exception 'customer_portrait_entries.message_ref đã có dữ liệu, dừng lại'; end if;
  end if;
end $$;

-- 2. Nhật ký lịch hẹn: bỏ theo dõi service_ids (nhật ký cũ giữ nguyên).
create or replace function public.log_clinic_appointment_change()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  f text;
  o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  n jsonb := to_jsonb(new);
  diff jsonb := '{}'::jsonb;
  act text := 'update';
begin
  if tg_op = 'INSERT' then
    act := 'create';
  elsif new.deleted_at is not null and old.deleted_at is null then
    act := 'delete';
  end if;

  foreach f in array array['scheduled_at', 'booking_confirm', 'visit_status', 'no_purchase_reason', 'no_purchase_note',
    'service_categories', 'staff_id', 'sales_id', 'technician_id'] loop
    if (o -> f) is distinct from (n -> f) then
      diff := diff || jsonb_build_object(f, jsonb_build_object('old', o -> f, 'new', n -> f));
    end if;
  end loop;

  -- Update chỉ chạm updated_at / cột không theo dõi → không log.
  if act = 'update' and diff = '{}'::jsonb then
    return null;
  end if;

  insert into public.clinic_appointment_logs (appointment_id, customer_id, action, changes, actor_id)
  values (new.id, new.customer_id, act, diff,
    coalesce((select auth.uid()), case when act = 'create' then new.created_by end));
  return null;
end;
$function$;

-- 3. Nhắc hẹn (giao diện đã gỡ 12/12/2026).
select cron.unschedule(jobid) from cron.job where jobname = 'daily-reminder-digest';
drop function if exists public.notify_daily_reminders();
drop table if exists public.customer_reminders;
drop function if exists public.notify_reminder_created();

-- 4. Người thực hiện thêm.
drop function if exists public.set_appointment_performers(uuid, jsonb);
drop table if exists public.appointment_performers;

-- 5. Ảnh Trước/Sau gắn lịch hẹn (ảnh giờ nằm ở tour, bucket customer-files).
drop policy if exists ba_photos_select on storage.objects;
drop policy if exists ba_photos_insert on storage.objects;
drop policy if exists ba_photos_delete on storage.objects;
drop table if exists public.appointment_photos;
drop function if exists public.can_access_ba_photos();

-- 6. Cột. Không dùng cascade: còn gì phụ thuộc thì báo lỗi và huỷ cả lần chạy.
alter table public.customers
  drop column if exists rating,
  drop column if exists voucher_code,
  drop column if exists voucher_date;
alter table public.clinic_appointments drop column if exists service_ids;
alter table public.customer_portrait_entries drop column if exists message_ref;

commit;

notify pgrst, 'reload schema';
