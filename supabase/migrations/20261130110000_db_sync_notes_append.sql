-- ============================================================================
-- Mục đích (openspec db-sync-notes-fetchall, 30/11/2026):
--   A. Đồng bộ DB với repo — làm phần còn thiếu của 20261123100000_drop_dead_finance_fields.sql.
--      KHÔNG chạy lại file cũ đó: nó định nghĩa lại tours_card_guard bản cũ (mất kiểm thẻ huỷ / hoàn của
--      20261127140000). File này chỉ làm các bước còn lại, dựa trên định nghĩa hiện tại trên DB:
--        1. Policy đọc treatment_card_items: thêm quyền tour / báo cáo (tiền tour đọc qua embed giá dòng thẻ
--           → Master thiếu quyền thì Hoá đơn / công tour ra trống).
--        2. log_clinic_appointment_change: bỏ 4 cột sắp drop khỏi danh sách theo dõi.
--        3. tours_protect_confirmation: bỏ confirmed_by.
--        4. tours_audit: tạo lại trigger không còn cột bill_amount.
--        5. Drop cột: clinic_appointments(bill_amount, paid_amount, note, sales_note),
--           tours(bill_amount, payment_method, note, claimed_at, confirmed_by). Đã kiểm 30/11: các cột tiền
--           đều trống; 3 note lịch hẹn cũ đã có trong notes jsonb.
--   B. Ghi chú nguyên tử: append_notes / remove_note (SECURITY INVOKER → RLS + quyền cột vẫn áp) thay cho
--      đọc mảng → nối → ghi đè (2 người ghi cùng lúc mất 1 ghi chú).
-- Thứ tự: SAU 20261130100000_tour_staff_guard_upload.sql. Deploy code mới (gọi RPC) SAU khi chạy file này.
-- Unique SĐT: chạy 20261119100000_customer_phone_unique.sql sau khi gộp khách trùng (xem memory-bank 30/11).
-- Chạy lại an toàn.
-- ============================================================================

-- A1. ----------------------------------------------------------------------------
drop policy if exists treatment_card_items_read on public.treatment_card_items;
create policy treatment_card_items_read on public.treatment_card_items for select to authenticated
  using ((select public.has_permission('cards.view', 'cards.edit', 'cards.delete',
    'tour.view', 'tour.edit', 'tour.delete', 'reports.view')));

-- A2. ----------------------------------------------------------------------------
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

  foreach f in array array['scheduled_at', 'booking_confirm', 'visit_status', 'service_categories', 'service_ids',
    'staff_id', 'sales_id', 'technician_id'] loop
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

-- A3. ----------------------------------------------------------------------------
create or replace function public.tours_protect_confirmation()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
begin
  if not public.is_admin() and (
    old.confirmed_at is not null
    or new.confirmed_at is distinct from old.confirmed_at
  ) then
    raise exception 'Tour đã xác nhận — chỉ admin được sửa' using errcode = '42501';
  end if;
  return new;
end;
$function$;

-- A4. ----------------------------------------------------------------------------
drop trigger if exists tours_audit on public.tours;
create trigger tours_audit
  after insert or update of tour_date, service_detail, service_session, card_item_id, customer_id, service_id,
    technician_id, confirmed_at, deleted_at or delete
  on public.tours for each row execute function public.card_audit_log();

-- A5. ----------------------------------------------------------------------------
alter table public.clinic_appointments
  drop column if exists bill_amount,
  drop column if exists paid_amount,
  drop column if exists note,
  drop column if exists sales_note;

alter table public.tours
  drop column if exists bill_amount,
  drop column if exists payment_method,
  drop column if exists note,
  drop column if exists claimed_at,
  drop column if exists confirmed_by;

-- B. Ghi chú nguyên tử ---------------------------------------------------------------
-- Chỉ các cột timeline đã biết. Trả true khi có dòng được cập nhật (RLS chặn → false).
create or replace function public.append_notes(p_table text, p_id uuid, p_column text, p_notes jsonb)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  n int;
begin
  if (p_table, p_column) not in (('customers', 'notes'), ('clinic_appointments', 'notes'),
      ('clinic_appointments', 'sales_notes'), ('tours', 'notes'))
     or jsonb_typeof(p_notes) is distinct from 'array' then
    raise exception 'bad_note_target' using errcode = '22023';
  end if;
  execute format('update public.%I set %I = coalesce(%I, ''[]''::jsonb) || $1 where id = $2',
    p_table, p_column, p_column) using p_notes, p_id;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

create or replace function public.remove_note(p_table text, p_id uuid, p_column text, p_note_id text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  n int;
begin
  if (p_table, p_column) not in (('customers', 'notes'), ('clinic_appointments', 'notes'),
      ('clinic_appointments', 'sales_notes'), ('tours', 'notes')) then
    raise exception 'bad_note_target' using errcode = '22023';
  end if;
  execute format('update public.%I set %I = coalesce((select jsonb_agg(e) from jsonb_array_elements(%I) e
      where e ->> ''id'' is distinct from $1), ''[]''::jsonb) where id = $2',
    p_table, p_column, p_column) using p_note_id, p_id;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

revoke execute on function public.append_notes(text, uuid, text, jsonb) from public, anon;
revoke execute on function public.remove_note(text, uuid, text, text) from public, anon;
grant execute on function public.append_notes(text, uuid, text, jsonb) to authenticated, service_role;
grant execute on function public.remove_note(text, uuid, text, text) to authenticated, service_role;

-- Kiểm tra sau khi chạy:
--   select column_name from information_schema.columns where table_name in ('tours','clinic_appointments')
--     and column_name in ('bill_amount','paid_amount','note','sales_note','payment_method','claimed_at','confirmed_by');  -- 0 dòng
--   select proname from pg_proc where proname in ('append_notes','remove_note');
