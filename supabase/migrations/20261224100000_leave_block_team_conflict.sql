-- Mục đích: chặn duyệt tay đơn nghỉ trùng ngày với người cùng bộ phận đã được duyệt (OpenSpec `leave-block-team-conflict`).
--   Áp dụng cho mọi người duyệt, kể cả admin. Muốn duyệt thì huỷ phép người kia trước.
--   Lỗi `leave_team_conflict`, tên người đang nghỉ nằm ở DETAIL. Đơn đã duyệt trước đây giữ nguyên.
-- Thứ tự: SAU 20261222100000_leave_auto_approve.sql. Chạy lại an toàn.

begin;

-- So với bản 20261210170000: chỉ thêm khối kiểm trùng bộ phận khi chờ → duyệt.
create or replace function public.leave_requests_before_update()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_reviewer boolean := (select public.is_admin())
    or ((select public.can_review_leave()) and old.user_id <> (select auth.uid()));
  v_team  text;
  v_names text;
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

    if new.status = 'approved' then
      select regexp_replace(p.department::text, '_leader$', '') into v_team
      from public.profiles p where p.id = old.user_id;

      if v_team is not null then
        -- Cùng khoá với leave_requests_before_insert: duyệt tay và tự duyệt cùng lúc không cùng lọt.
        perform pg_advisory_xact_lock(hashtextextended('leave:' || v_team, 0));

        -- Cùng điều kiện team_conflict ở leave_requests_before_insert; sửa một nơi thì sửa cả hai.
        select string_agg(distinct p.user_name, ', ') into v_names
        from public.leave_requests o
        join public.profiles p on p.id = o.user_id
        where o.user_id <> old.user_id
          and o.status = 'approved'
          and p.status = 'active'
          and regexp_replace(p.department::text, '_leader$', '') = v_team
          and o.start_date <= old.end_date and o.end_date >= old.start_date;

        if v_names is not null then
          raise exception 'leave_team_conflict' using errcode = 'P0001', detail = v_names;
        end if;
      end if;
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

commit;
