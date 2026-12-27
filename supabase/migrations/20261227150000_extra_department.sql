-- ============================================================================
-- Migration: Bộ phận kiêm nhiệm, một người có quyền của 2 bộ phận (OpenSpec: extra-department) — LAVIAN-CRM
-- Copy toàn bộ file vào Supabase SQL Editor, chạy 1 lần. Chạy lại an toàn. Chạy TRƯỚC khi deploy code.
-- Phụ thuộc (đã chạy): 20261122130000_rls_by_permission.sql, 20261128100000_realtime_notifications.sql.
--
-- Bộ phận chính (`department`) vẫn quyết định vai trò: danh sách chọn nhân viên, báo cáo, nhóm nghỉ phép, thông báo.
-- `extra_department` chỉ cộng thêm quyền và tài liệu của bộ phận đó. Chỉ quản trị viên sửa được (policy profiles_admin_update).
-- Không tạo khoá ngoại tới department_permissions: có 2 khoá ngoại thì truy vấn kèm quyền ở lib/auth.ts báo mơ hồ.
-- ============================================================================

alter table public.profiles add column if not exists extra_department public.user_department;
grant select (extra_department), update (extra_department) on public.profiles to authenticated;

alter table public.profiles drop constraint if exists profiles_extra_department_check;
alter table public.profiles add constraint profiles_extra_department_check
  check (extra_department is null or (department is not null and extra_department <> department));

create or replace function public.has_permission(variadic keys text[])
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    left join public.department_permissions dp on dp.department in (p.department, p.extra_department)
    where p.id = (select auth.uid())
      and p.status = 'active'
      and (p.role = 'admin' or dp.permissions && keys)
  );
$$;

create or replace function public.can_view_document(depts public.user_department[])
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.status = 'active'
      and (p.role = 'admin' or cardinality(depts) = 0 or p.department = any (depts) or p.extra_department = any (depts))
  );
$$;

create or replace function public.notify_document_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.notify_users(
    array(select p.id from public.profiles p
          where p.role = 'admin' or cardinality(new.departments) = 0
            or p.department = any (new.departments) or p.extra_department = any (new.departments)),
    'document_new',
    jsonb_build_object('title', new.title, 'by', (select p.user_name from public.profiles p where p.id = new.created_by)),
    '/documents/' || new.id, 'doc:' || new.id, coalesce(auth.uid(), new.created_by), '{}');
  return new;
end;
$$;

notify pgrst, 'reload schema';
