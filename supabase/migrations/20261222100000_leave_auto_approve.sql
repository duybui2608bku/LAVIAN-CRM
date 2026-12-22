-- Mục đích: Lịch OFF tự động duyệt (OpenSpec `leave-auto-approve`). Đơn đạt đủ 3 điều kiện → Đã duyệt ngay khi gửi;
--   không đạt → Chờ duyệt, cột review_flags ghi điều kiện chưa đạt để quản lý quyết định:
--   - short_notice:  báo trước chưa đủ 3 ngày (tính theo ngày giờ VN).
--   - team_conflict: đã có người cùng nhóm (bộ phận, gộp Leader) được duyệt nghỉ trùng ngày; nửa ngày cũng tính.
--   - weekend_limit: quá 1 ngày Thứ 6 / 7 / Chủ nhật trong cùng tháng (Thứ 2 – Thứ 5 không giới hạn).
--   Tài khoản chưa có bộ phận thì không xét team_conflict. Đơn tự duyệt: reviewed_by để trống, reviewed_at = giờ gửi.
--   Đơn đã có trước đây giữ nguyên.
-- Thứ tự: SAU 20261210170000_leave_reviewer_telesales_leader.sql. Chạy TRƯỚC khi deploy app. Chạy lại an toàn.

begin;

alter table public.leave_requests add column if not exists review_flags text[] not null default '{}';

-- security definer: đọc đủ bộ phận + đơn của người khác, không phụ thuộc RLS của người gửi.
create or replace function public.leave_requests_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_team  text;
  v_flags text[] := '{}';
begin
  new.user_id := (select auth.uid());
  new.review_note := null;
  new.reviewed_by := null;
  new.reviewed_at := null;
  new.reason := btrim(new.reason);

  select regexp_replace(p.department::text, '_leader$', '') into v_team
  from public.profiles p where p.id = new.user_id;

  -- Hai người cùng nhóm gửi cùng lúc: xếp hàng, người sau thấy đơn của người trước.
  perform pg_advisory_xact_lock(hashtextextended('leave:' || coalesce(v_team, new.user_id::text), 0));

  if exists (
    select 1 from public.leave_requests o
    where o.user_id = new.user_id
      and o.status in ('pending', 'approved')
      and o.start_date <= new.end_date and o.end_date >= new.start_date
      and not (o.period <> 'full' and new.period <> 'full' and o.period <> new.period)
  ) then
    raise exception 'leave_overlap' using errcode = 'P0001';
  end if;

  if new.start_date < v_today + 3 then
    v_flags := v_flags || 'short_notice'::text;
  end if;

  if v_team is not null and exists (
    select 1 from public.leave_requests o
    join public.profiles p on p.id = o.user_id
    where o.user_id <> new.user_id
      and o.status = 'approved'
      and p.status = 'active'
      and regexp_replace(p.department::text, '_leader$', '') = v_team
      and o.start_date <= new.end_date and o.end_date >= new.start_date
  ) then
    v_flags := v_flags || 'team_conflict'::text;
  end if;

  if exists (
    select 1
    from (
      select new.start_date + g as d, true as mine
      from generate_series(0, new.end_date - new.start_date) g
      union all
      select o.start_date + g, false
      from public.leave_requests o, generate_series(0, o.end_date - o.start_date) g
      where o.user_id = new.user_id and o.status = 'approved'
    ) x
    where extract(isodow from x.d) in (5, 6, 7)
    group by date_trunc('month', x.d::timestamp)
    having count(distinct x.d) > 1 and bool_or(x.mine)
  ) then
    v_flags := v_flags || 'weekend_limit'::text;
  end if;

  new.review_flags := v_flags;
  if cardinality(v_flags) = 0 then
    new.status := 'approved';
    new.reviewed_at := now();
  else
    new.status := 'pending';
  end if;
  return new;
end;
$$;

revoke execute on function public.leave_requests_before_insert() from public, anon, authenticated;

-- Đơn tự duyệt → người duyệt nhận tin để biết (leave_auto_approved), không phải tin nhờ duyệt.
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
      case when new.status = 'approved' then 'leave_auto_approved' else 'leave_requested' end,
      v_data, case when new.status = 'approved' then '/leave/calendar' else '/leave/approvals' end,
      v_ref, new.user_id, '{}');
  elsif new.status is distinct from old.status and new.status in ('approved', 'rejected', 'cancelled') then
    perform public.notify_users(array[new.user_id], 'leave_' || new.status, v_data, '/leave', v_ref,
      (select auth.uid()), '{}');
  end if;
  return new;
end;
$$;

revoke execute on function public.notify_leave_request() from public, anon, authenticated;

commit;
