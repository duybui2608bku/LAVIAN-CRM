-- Status khách (customers.stage) tự động theo lịch hẹn, tiền cọc, thẻ (openspec/changes/auto-customer-status).
-- Chạy TRƯỚC khi deploy app. Chạy lại an toàn. KHÔNG sửa dữ liệu cũ (khách đang lệch: xem supabase/checks/customer-stage.sql).
-- Chạy SAU 20261216100000_hide_sheet_data.sql.
--
-- 1. customer_auto_stage: Status cao nhất mà lịch / cọc / thẻ CRM chứng minh; không có gì cao hơn thì giữ Status đang chọn.
-- 2. customers: mọi đường ghi Status / tiền cọc đều qua hàm trên → chỉ nâng, không bị form cũ kéo lùi.
-- 3. clinic_appointments: tạo / dời lịch → Đã đặt lịch; đã đến → Đã đến; gỡ lịch đã đến duy nhất → về Đã đặt lịch (có cọc: Đã đặt cọc).
-- 4. Bán thẻ → lịch hôm đó còn Chưa đến / Đổi lịch thành Đã đến.
-- 5. Xác nhận tour → lịch cùng ngày thành Đã thực hiện.
-- Huỷ thẻ KHÔNG đổi Status (chủ dự án chốt 16/12/2026).

begin;
set local lock_timeout = '5s';

-- 1 ---------------------------------------------------------------------------
create or replace function public.customer_auto_stage(p_customer_id uuid, p_stage text, p_deposit numeric)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_stage = 'purchase' or exists (
      select 1 from public.treatment_cards c
      where c.customer_id = p_customer_id and c.cancelled_at is null and c.sheet_ref is null) then 'purchase'
    when p_stage = 'show_up' or exists (
      select 1 from public.clinic_appointments a
      where a.customer_id = p_customer_id and a.checked_in and a.deleted_at is null and a.sheet_ref is null) then 'show_up'
    when p_stage = 'deposited' or p_deposit > 0 then 'deposited'
    -- Lịch chờ tính từ đầu ngày hôm nay: khách đã lỡ hẹn vẫn chuyển về Cân nhắc để hẹn gọi lại được.
    when p_stage = 'booked' or exists (
      select 1 from public.clinic_appointments a
      where a.customer_id = p_customer_id and a.visit_status in ('waiting', 'rescheduled')
        and a.deleted_at is null and a.sheet_ref is null
        and a.scheduled_at >= date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh') then 'booked'
    else p_stage
  end;
$$;
revoke execute on function public.customer_auto_stage(uuid, text, numeric) from public, anon, authenticated;

-- 2 ---------------------------------------------------------------------------
create or replace function public.customers_auto_stage()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old text := case when tg_op = 'UPDATE' then old.stage else 'consulting' end;
begin
  -- Đã đến / Đã mua không chọn tay: quay về Status cũ, có lịch đã đến / có thẻ thì dòng dưới nâng lên lại.
  if new.stage in ('show_up', 'purchase') and new.stage is distinct from v_old then
    new.stage := v_old;
  end if;
  new.stage := public.customer_auto_stage(new.id, new.stage, new.deposit_amount);
  if new.stage not in ('potential', 'consider') then
    new.follow_up_at := null;
  end if;
  return new;
end;
$$;
revoke execute on function public.customers_auto_stage() from public, anon, authenticated;

-- Tên bắt đầu bằng "customers_a" để chạy trước customers_track_conversion (trigger cùng loại chạy theo thứ tự chữ cái).
drop trigger if exists customers_auto_stage on public.customers;
create trigger customers_auto_stage
  before insert or update of stage, deposit_amount on public.customers
  for each row execute function public.customers_auto_stage();

-- Bỏ "of stage": nhập tiền cọc cũng làm Status đổi, lúc đó vẫn phải ghi ngày chuyển đổi.
drop trigger if exists customers_track_conversion on public.customers;
create trigger customers_track_conversion
  before update on public.customers
  for each row
  when (old.stage is distinct from new.stage)
  execute function public.track_customer_conversion();

-- 3 ---------------------------------------------------------------------------
create or replace function public.sync_customer_show_up()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sheet_ref is not null then return null; end if;
  if tg_op = 'UPDATE' and old.checked_in and old.deleted_at is null and not (new.checked_in and new.deleted_at is null) then
    -- Còn lịch đã đến khác hoặc có cọc → trigger customers_auto_stage tự nâng lại.
    update public.customers set stage = 'booked' where id = new.customer_id and stage = 'show_up';
  else
    update public.customers c set stage = public.customer_auto_stage(c.id, c.stage, c.deposit_amount)
    where c.id = new.customer_id and c.stage <> public.customer_auto_stage(c.id, c.stage, c.deposit_amount);
  end if;
  return null;
end;
$$;
revoke execute on function public.sync_customer_show_up() from public, anon, authenticated;

drop trigger if exists clinic_appointments_sync_show_up on public.clinic_appointments;
create trigger clinic_appointments_sync_show_up
  after insert or update of checked_in, visit_status, scheduled_at, deleted_at on public.clinic_appointments
  for each row execute function public.sync_customer_show_up();

-- Chốt quyền đổi trạng thái lịch: giữ nguyên bản cũ, thêm 1 điều kiện bỏ qua khi thay đổi đến từ trigger khác (bán thẻ, xác nhận tour).
create or replace function public.clinic_appointments_visit_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_arrived constant text[] := array['arrived', 'in_progress', 'done'];
  v_dept text;
begin
  if auth.uid() is null or public.is_admin() or pg_trigger_depth() > 1 then return new; end if;
  if tg_op = 'UPDATE' and new.deleted_at is distinct from old.deleted_at and not public.has_permission('appointments.delete') then
    raise exception 'appointment_delete_forbidden' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.visit_status is not distinct from old.visit_status then return new; end if;
  -- Chưa đến ↔ chưa đến (chờ / đổi lịch / huỷ): Telesales làm được.
  if not new.visit_status = any (v_arrived) and (tg_op = 'INSERT' or not old.visit_status = any (v_arrived)) then return new; end if;
  select department::text into v_dept from public.profiles where id = auth.uid();
  if v_dept in ('sales', 'sales_leader') or (v_dept in ('technician', 'technician_leader') and new.visit_status = 'done') then
    return new;
  end if;
  raise exception 'visit_status_forbidden' using errcode = '42501';
end;
$$;
revoke execute on function public.clinic_appointments_visit_guard() from public, anon, authenticated;

-- 4 ---------------------------------------------------------------------------
create or replace function public.treatment_cards_mark_arrived()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- 1 lịch / ngày: đã có lịch khác đến rồi thì thôi, không đếm khách đến 2 lần.
  update public.clinic_appointments a set visit_status = 'arrived'
  where a.visit_status in ('waiting', 'rescheduled') and a.id = (
    select b.id from public.clinic_appointments b
    where b.customer_id = new.customer_id and b.deleted_at is null and b.sheet_ref is null and b.visit_status <> 'cancelled'
      and (b.scheduled_at at time zone 'Asia/Ho_Chi_Minh')::date = (new.created_at at time zone 'Asia/Ho_Chi_Minh')::date
    order by b.checked_in desc, b.scheduled_at limit 1);
  return null;
end;
$$;
revoke execute on function public.treatment_cards_mark_arrived() from public, anon, authenticated;

drop trigger if exists treatment_cards_mark_arrived on public.treatment_cards;
create trigger treatment_cards_mark_arrived
  after insert on public.treatment_cards
  for each row when (new.sheet_ref is null)
  execute function public.treatment_cards_mark_arrived();

-- 5 ---------------------------------------------------------------------------
create or replace function public.tours_confirm_done()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.clinic_appointments a
  set visit_status = 'done', technician_id = coalesce(a.technician_id, new.technician_id) -- Đã thực hiện cần Master
  where a.visit_status <> 'done' and a.id = (
    select b.id from public.clinic_appointments b
    where b.customer_id = new.customer_id and b.deleted_at is null and b.sheet_ref is null and b.visit_status <> 'cancelled'
      and (b.scheduled_at at time zone 'Asia/Ho_Chi_Minh')::date = new.tour_date
    order by b.visit_status = 'done' desc, b.checked_in desc, b.scheduled_at limit 1);
  return null;
end;
$$;
revoke execute on function public.tours_confirm_done() from public, anon, authenticated;

drop trigger if exists tours_confirm_done on public.tours;
create trigger tours_confirm_done
  after update of confirmed_at on public.tours
  for each row when (old.confirmed_at is null and new.confirmed_at is not null and new.technician_id is not null and new.deleted_at is null)
  execute function public.tours_confirm_done();

commit;
