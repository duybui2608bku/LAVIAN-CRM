-- Mục đích: Đơn xin nghỉ phép của nhân viên (OpenSpec `staff-leave-requests`).
--   - public.leave_requests: nhân viên tạo đơn (loại, từ ngày → đến ngày, cả ngày / sáng / chiều, lý do);
--     admin duyệt / từ chối (kèm ghi chú); chủ đơn huỷ đơn còn chờ; admin huỷ được đơn đã duyệt.
--   - Không xoá đơn (giữ lịch sử). Không sửa ngày — huỷ rồi tạo lại.
--   - Đọc: đơn của mình + admin đọc hết + MỌI user đọc đơn đã duyệt (trang Lịch nghỉ của cả nhóm).
--   - Thông báo qua notify_users(): đơn mới → admin; duyệt / từ chối / huỷ (bởi admin) → người xin. ref = 'leave:<id>'.
-- Thứ tự: SAU 20261128100000_realtime_notifications.sql (dùng notify_users, is_admin(), set_updated_at()).
-- Chạy lại an toàn.

begin;

-- 1) Bảng --------------------------------------------------------------------
create table if not exists public.leave_requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  kind        text not null default 'annual' check (kind in ('annual', 'sick', 'unpaid', 'other')),
  start_date  date not null,
  end_date    date not null,
  period      text not null default 'full' check (period in ('full', 'morning', 'afternoon')),
  reason      text not null check (length(btrim(reason)) between 1 and 1000),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  review_note text check (review_note is null or length(review_note) <= 1000),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint leave_requests_range check (end_date >= start_date and end_date - start_date < 90),
  -- Nửa ngày chỉ khi nghỉ đúng 1 ngày.
  constraint leave_requests_half_day check (period = 'full' or start_date = end_date)
);
create index if not exists leave_requests_user_idx on public.leave_requests (user_id, start_date);
create index if not exists leave_requests_dates_idx on public.leave_requests (end_date, start_date);
create index if not exists leave_requests_reviewed_by_idx on public.leave_requests (reviewed_by);

-- 2) Trigger -----------------------------------------------------------------
-- Tạo đơn: người xin = người đăng nhập, Chờ duyệt, xoá trường duyệt; chặn trùng với đơn còn hiệu lực của mình
-- (sáng + chiều cùng 1 ngày thì được).
create or replace function public.leave_requests_before_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.user_id := (select auth.uid());
  new.status := 'pending';
  new.review_note := null;
  new.reviewed_by := null;
  new.reviewed_at := null;
  new.reason := btrim(new.reason);

  if exists (
    select 1 from public.leave_requests o
    where o.user_id = new.user_id
      and o.status in ('pending', 'approved')
      and o.start_date <= new.end_date and o.end_date >= new.start_date
      and not (o.period <> 'full' and new.period <> 'full' and o.period <> new.period)
  ) then
    raise exception 'leave_overlap' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists leave_requests_before_insert on public.leave_requests;
create trigger leave_requests_before_insert
  before insert on public.leave_requests
  for each row execute function public.leave_requests_before_insert();

-- Đổi trạng thái: chờ → duyệt / từ chối (admin); chờ → huỷ (chủ đơn / admin); duyệt → huỷ (admin).
-- Chỉ admin ghi được ghi chú duyệt. Duyệt / từ chối → lưu người + giờ duyệt.
create or replace function public.leave_requests_before_update()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_admin boolean := (select public.is_admin());
begin
  if not v_admin then
    new.review_note := old.review_note;
  end if;

  if new.status is distinct from old.status then
    if not (
      (old.status = 'pending' and new.status in ('approved', 'rejected') and v_admin)
      or (old.status = 'pending' and new.status = 'cancelled')
      or (old.status = 'approved' and new.status = 'cancelled' and v_admin)
    ) then
      raise exception 'leave_bad_transition' using errcode = 'P0001';
    end if;
    if new.status in ('approved', 'rejected') then
      new.reviewed_by := (select auth.uid());
      new.reviewed_at := now();
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists leave_requests_before_update on public.leave_requests;
create trigger leave_requests_before_update
  before update on public.leave_requests
  for each row execute function public.leave_requests_before_update();

-- Thông báo. Đơn mới → mọi admin; đổi trạng thái → người xin (chủ đơn tự huỷ thì không báo ai).
create or replace function public.notify_leave_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_data jsonb := jsonb_build_object(
    'by', (select p.user_name from public.profiles p where p.id = new.user_id),
    'kind', new.kind, 'start_date', new.start_date, 'end_date', new.end_date, 'period', new.period,
    'note', new.review_note);
  v_ref text := 'leave:' || new.id;
begin
  if tg_op = 'INSERT' then
    perform public.notify_users(array(select p.id from public.profiles p where p.role = 'admin'),
      'leave_requested', v_data, '/leave/approvals', v_ref, new.user_id, '{}');
  elsif new.status is distinct from old.status and new.status in ('approved', 'rejected', 'cancelled') then
    perform public.notify_users(array[new.user_id], 'leave_' || new.status, v_data, '/leave', v_ref,
      (select auth.uid()), '{}');
  end if;
  return new;
end;
$$;

revoke execute on function public.notify_leave_request() from public, anon, authenticated;

drop trigger if exists leave_requests_notify on public.leave_requests;
create trigger leave_requests_notify
  after insert or update of status on public.leave_requests
  for each row execute function public.notify_leave_request();

-- 3) RLS ---------------------------------------------------------------------
alter table public.leave_requests enable row level security;

drop policy if exists leave_requests_read on public.leave_requests;
create policy leave_requests_read on public.leave_requests
  for select to authenticated
  using (user_id = (select auth.uid()) or status = 'approved' or (select public.is_admin()));

drop policy if exists leave_requests_insert on public.leave_requests;
create policy leave_requests_insert on public.leave_requests
  for insert to authenticated
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'active'));

-- Admin sửa mọi đơn; chủ đơn chỉ huỷ đơn còn chờ (trigger kiểm chuyển trạng thái).
drop policy if exists leave_requests_update on public.leave_requests;
create policy leave_requests_update on public.leave_requests
  for update to authenticated
  using ((select public.is_admin()) or (user_id = (select auth.uid()) and status = 'pending'))
  with check ((select public.is_admin()) or (user_id = (select auth.uid()) and status = 'cancelled'));

revoke all on public.leave_requests from anon, authenticated;
grant select, insert on public.leave_requests to authenticated;
grant update (status, review_note) on public.leave_requests to authenticated;

commit;
