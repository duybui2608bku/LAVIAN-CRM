-- Mục đích: Leader Telesales (profiles.department = 'telesales_leader') duyệt đơn nghỉ phép như admin.
--   - public.can_review_leave(): admin hoặc Leader Telesales.
--   - Duyệt / từ chối / thu hồi đơn đã duyệt + ghi chú duyệt: admin hoặc Leader Telesales; Leader KHÔNG tự duyệt đơn của mình.
--   - Đọc: người duyệt đọc mọi đơn (trang Duyệt đơn nghỉ).
--   - Thông báo đơn mới: gửi cả admin + Leader Telesales (trừ chính người xin).
-- Thứ tự: SAU 20261208100000_leave_requests.sql. Chạy lại an toàn.

begin;

create or replace function public.can_review_leave()
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and (role = 'admin' or department = 'telesales_leader')
  );
$$;

revoke execute on function public.can_review_leave() from public, anon;
grant execute on function public.can_review_leave() to authenticated;

-- Đổi trạng thái: chờ → duyệt / từ chối (người duyệt); chờ → huỷ (chủ đơn / người duyệt); duyệt → huỷ (người duyệt).
-- Người duyệt = admin, hoặc Leader Telesales với đơn KHÔNG phải của mình.
create or replace function public.leave_requests_before_update()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_reviewer boolean := (select public.is_admin())
    or ((select public.can_review_leave()) and old.user_id <> (select auth.uid()));
begin
  if not v_reviewer then
    new.review_note := old.review_note;
  end if;

  if new.status is distinct from old.status then
    if not (
      (old.status = 'pending' and new.status in ('approved', 'rejected') and v_reviewer)
      or (old.status = 'pending' and new.status = 'cancelled')
      or (old.status = 'approved' and new.status = 'cancelled' and v_reviewer)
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
    perform public.notify_users(array(select p.id from public.profiles p
        where (p.role = 'admin' or p.department = 'telesales_leader') and p.id <> new.user_id),
      'leave_requested', v_data, '/leave/approvals', v_ref, new.user_id, '{}');
  elsif new.status is distinct from old.status and new.status in ('approved', 'rejected', 'cancelled') then
    perform public.notify_users(array[new.user_id], 'leave_' || new.status, v_data, '/leave', v_ref,
      (select auth.uid()), '{}');
  end if;
  return new;
end;
$$;

revoke execute on function public.notify_leave_request() from public, anon, authenticated;

drop policy if exists leave_requests_read on public.leave_requests;
create policy leave_requests_read on public.leave_requests
  for select to authenticated
  using (user_id = (select auth.uid()) or status = 'approved' or (select public.can_review_leave()));

-- Người duyệt sửa mọi đơn (trigger chặn Leader tự duyệt đơn mình); chủ đơn chỉ huỷ đơn còn chờ.
drop policy if exists leave_requests_update on public.leave_requests;
create policy leave_requests_update on public.leave_requests
  for update to authenticated
  using ((select public.can_review_leave()) or (user_id = (select auth.uid()) and status = 'pending'))
  with check ((select public.can_review_leave()) or (user_id = (select auth.uid()) and status = 'cancelled'));

commit;
