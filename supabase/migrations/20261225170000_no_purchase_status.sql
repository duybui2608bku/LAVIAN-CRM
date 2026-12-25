-- Lịch hẹn thêm trạng thái "Đã đến không mua" (no_purchase) kèm lý do (openspec/changes/no-purchase-status).
-- Chạy TRƯỚC khi deploy app. Chạy lại an toàn. Không sửa dữ liệu cũ.
-- Chạy SAU 20261216140000_auto_customer_stage.sql.
--
-- 1. Cột no_purchase_reason / no_purchase_note + ràng buộc.
-- 2. checked_in: no_purchase tính là đã đến; đổi sang trạng thái khác thì xoá lý do.
-- 3. Quyền: chỉ Sales / Sales Leader / quản trị viên chọn được (như Đã đến).
-- 4. Nhật ký lịch hẹn ghi thêm lý do.
-- 5. Bán thẻ trong ngày → lịch đang "Đã đến không mua" về Đã đến.

begin;
set local lock_timeout = '5s';

-- 1 ---------------------------------------------------------------------------
alter table public.clinic_appointments
  add column if not exists no_purchase_reason text,
  add column if not exists no_purchase_note text;

alter table public.clinic_appointments drop constraint if exists clinic_appointments_visit_status_check;
alter table public.clinic_appointments
  add constraint clinic_appointments_visit_status_check
  check (visit_status in ('waiting', 'arrived', 'in_progress', 'done', 'no_purchase', 'rescheduled', 'cancelled'));

-- Danh sách khớp NO_PURCHASE_REASONS (types/appointment.ts).
alter table public.clinic_appointments drop constraint if exists clinic_appointments_no_purchase_reason_check;
alter table public.clinic_appointments
  add constraint clinic_appointments_no_purchase_reason_check
  check (no_purchase_reason in ('price', 'thinking', 'family', 'fear', 'not_suitable', 'no_service', 'no_time', 'competitor', 'other'));

alter table public.clinic_appointments drop constraint if exists clinic_appointments_no_purchase_needs_reason;
alter table public.clinic_appointments
  add constraint clinic_appointments_no_purchase_needs_reason
  check (visit_status <> 'no_purchase' or (no_purchase_reason is not null
    and (no_purchase_reason <> 'other' or btrim(coalesce(no_purchase_note, '')) <> '')));

comment on column public.clinic_appointments.visit_status is
  'Status lịch hẹn: waiting | arrived | in_progress | done | no_purchase | rescheduled | cancelled. checked_in tính từ cột này.';
comment on column public.clinic_appointments.no_purchase_reason is 'Lý do khách đến không mua — chỉ có khi visit_status = no_purchase.';
comment on column public.clinic_appointments.no_purchase_note is 'Chi tiết lý do không mua (bắt buộc khi lý do = other).';

-- 2 ---------------------------------------------------------------------------
create or replace function public.sync_appointment_checked_in()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.checked_in and new.visit_status in ('waiting', 'rescheduled', 'cancelled') then
      new.visit_status := 'arrived';
    else
      new.checked_in := new.visit_status in ('arrived', 'in_progress', 'done', 'no_purchase');
    end if;
  elsif new.visit_status is distinct from old.visit_status then
    new.checked_in := new.visit_status in ('arrived', 'in_progress', 'done', 'no_purchase');
  elsif new.checked_in is distinct from old.checked_in then
    new.visit_status := case when new.checked_in then 'arrived' else 'waiting' end;
  end if;
  if new.visit_status <> 'no_purchase' then
    new.no_purchase_reason := null;
    new.no_purchase_note := null;
  end if;
  return new;
end;
$$;
revoke execute on function public.sync_appointment_checked_in() from public, anon, authenticated;

-- 3 ---------------------------------------------------------------------------
create or replace function public.clinic_appointments_visit_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_arrived constant text[] := array['arrived', 'in_progress', 'done', 'no_purchase'];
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
create or replace function public.log_clinic_appointment_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
    'service_categories', 'service_ids', 'staff_id', 'sales_id', 'technician_id'] loop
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
$$;
revoke execute on function public.log_clinic_appointment_change() from public, anon, authenticated;

-- 5 ---------------------------------------------------------------------------
create or replace function public.treatment_cards_mark_arrived()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- 1 lịch / ngày: đã có lịch khác đến rồi thì thôi, không đếm khách đến 2 lần.
  update public.clinic_appointments a set visit_status = 'arrived'
  where a.visit_status in ('waiting', 'rescheduled', 'no_purchase') and a.id = (
    select b.id from public.clinic_appointments b
    where b.customer_id = new.customer_id and b.deleted_at is null and b.sheet_ref is null and b.visit_status <> 'cancelled'
      and (b.scheduled_at at time zone 'Asia/Ho_Chi_Minh')::date = (new.created_at at time zone 'Asia/Ho_Chi_Minh')::date
    order by b.checked_in desc, b.scheduled_at limit 1);
  return null;
end;
$$;
revoke execute on function public.treatment_cards_mark_arrived() from public, anon, authenticated;

commit;
