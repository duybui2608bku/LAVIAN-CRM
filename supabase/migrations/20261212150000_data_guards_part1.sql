-- Siết quyền ghi dữ liệu — PHẦN 1/2 (openspec/changes/rls-tighten-sales-tour).
-- THỨ TỰ: chạy file này TRƯỚC khi đưa bản app mới lên. Bản app cũ vẫn chạy bình thường.
--         Phần 2 (20261212160000_data_guards_part2.sql) chỉ chạy SAU KHI app mới đã lên production.
-- Chạy lại an toàn. Không đổi dữ liệu có sẵn.
--
-- 1. append_notes / remove_note: tự kiểm quyền, DB đóng dấu người ghi + giờ, chỉ người ghi hoặc quản trị viên xoá.
-- 2. set_customer_address: Sales sửa địa chỉ khách mà không cần quyền sửa cả bảng khách.
-- 3. can_review_leave: người duyệt nghỉ phép phải đang hoạt động.

-- ── Ai ghi được ghi chú ở bảng nào (khớp server action). auth.uid() rỗng = service key (lead-form). ──
create or replace function public.can_write_note(p_table text, p_column text)
returns boolean
language plpgsql
stable
set search_path = ''
as $$
begin
  if (p_table, p_column) not in (('customers', 'notes'), ('clinic_appointments', 'notes'),
      ('clinic_appointments', 'sales_notes'), ('tours', 'notes')) then
    raise exception 'bad_note_target' using errcode = '22023';
  end if;
  return (select auth.uid()) is null or case p_table
    when 'customers' then public.has_permission('customers.view', 'customers.edit', 'appointments.view', 'appointments.edit', 'cards.edit', 'care.edit')
    when 'clinic_appointments' then public.has_permission('appointments.edit')
    else public.has_permission('tour.edit') -- tour của ai / đã xác nhận: trigger tours_staff_guard + tours_protect_confirmation chặn
  end;
end;
$$;

create or replace function public.append_notes(p_table text, p_id uuid, p_column text, p_notes jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_notes jsonb := p_notes;
  n int;
begin
  if jsonb_typeof(p_notes) is distinct from 'array' then
    raise exception 'bad_note_target' using errcode = '22023';
  end if;
  if not public.can_write_note(p_table, p_column) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_uid is not null then
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', coalesce(e ->> 'id', gen_random_uuid()::text), 'title', e -> 'title', 'text', e ->> 'text',
        'at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'by', coalesce(nullif(p.user_name, ''), p.email), 'by_id', v_uid) order by o), '[]'::jsonb)
    into v_notes
    from jsonb_array_elements(p_notes) with ordinality as x(e, o)
    join public.profiles p on p.id = v_uid;
  end if;
  execute format('update public.%I set %I = coalesce(%I, ''[]''::jsonb) || $1 where id = $2 and deleted_at is null',
    p_table, p_column, p_column) using v_notes, p_id;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

create or replace function public.remove_note(p_table text, p_id uuid, p_column text, p_note_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_any boolean := v_uid is null or public.is_admin(); -- xoá được ghi chú của người khác
  n int;
begin
  if not public.can_write_note(p_table, p_column) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  execute format('update public.%1$I set %2$I = coalesce((select jsonb_agg(e order by o)
      from jsonb_array_elements(%2$I) with ordinality as x(e, o)
      where not (e ->> ''id'' is not distinct from $1 and ($3 or e ->> ''by_id'' is not distinct from $4))), ''[]''::jsonb)
    where id = $2', p_table, p_column) using p_note_id, p_id, v_any, v_uid::text;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

create or replace function public.set_customer_address(p_customer_id uuid, p_region_code text, p_address_detail text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('appointments.edit', 'customers.edit') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.customers set region_code = nullif(p_region_code, ''), address_detail = nullif(left(p_address_detail, 500), '')
  where id = p_customer_id and deleted_at is null;
  return found;
end;
$$;

create or replace function public.can_review_leave()
returns boolean
language sql
stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and status = 'active' and (role = 'admin' or department = 'telesales_leader')
  );
$$;

revoke execute on function public.can_write_note(text, text) from public, anon;
revoke execute on function public.append_notes(text, uuid, text, jsonb) from public, anon;
revoke execute on function public.remove_note(text, uuid, text, text) from public, anon;
revoke execute on function public.set_customer_address(uuid, text, text) from public, anon;
grant execute on function public.can_write_note(text, text) to authenticated, service_role;
grant execute on function public.append_notes(text, uuid, text, jsonb) to authenticated, service_role;
grant execute on function public.remove_note(text, uuid, text, text) to authenticated, service_role;
grant execute on function public.set_customer_address(uuid, text, text) to authenticated;
