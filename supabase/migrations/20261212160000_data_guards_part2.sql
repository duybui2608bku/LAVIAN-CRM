-- Siết quyền ghi dữ liệu — PHẦN 2/2 (openspec/changes/rls-tighten-sales-tour).
-- THỨ TỰ: chỉ chạy SAU KHI đã chạy 20261212150000_data_guards_part1.sql VÀ app mới đã lên production.
--         Chạy sớm hơn: Sales không lưu được địa chỉ khách ở app cũ.
-- Chạy lại an toàn. Không đổi dữ liệu khách / lịch / tour; chỉ khoá Auth các tài khoản vốn đã bị khoá ở CRM.
-- Quay lại luật cũ: xem khối cuối file.

-- ── 1. Khách: sửa trực tiếp chỉ customers.edit; không ai xoá cứng ──
drop policy if exists customers_update on public.customers;
create policy customers_update on public.customers for update to authenticated
  using ((select public.has_permission('customers.edit')))
  with check ((select public.has_permission('customers.edit')));

drop policy if exists customers_delete on public.customers;
revoke delete on public.customers from authenticated;

-- ── 2. Nhật ký thay đổi nhạy cảm của khách → card_audit (card_id rỗng → chỉ quản trị viên đọc) ──
-- Chỉ lưu các cột theo dõi, không lưu cả dòng (có tin nhắn, SĐT).
create or replace function public.customer_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_keys constant text[] := array['deposit_amount', 'staff_id', 'sales_id', 'stage', 'referrer_id', 'deleted_at'];
  v_old jsonb;
  v_new jsonb;
begin
  select jsonb_object_agg(k, to_jsonb(old) -> k), jsonb_object_agg(k, to_jsonb(new) -> k) into v_old, v_new
  from unnest(v_keys) k where to_jsonb(old) -> k is distinct from to_jsonb(new) -> k;
  if v_old is null then return null; end if;
  insert into public.card_audit (table_name, row_id, card_id, op, old_row, new_row, actor)
  values ('customers', new.id, null, 'UPDATE', v_old, v_new,
    -- lead-form ghi bằng service key (không có auth.uid()) → server gửi kèm người thao tác ở header x-actor-id.
    coalesce(auth.uid(), nullif(nullif(current_setting('request.headers', true), '')::json ->> 'x-actor-id', '')::uuid));
  return null;
end;
$$;
revoke execute on function public.customer_audit_log() from public, anon, authenticated;

drop trigger if exists customers_audit on public.customers;
create trigger customers_audit after update on public.customers
  for each row execute function public.customer_audit_log();

-- ── 3. Lịch hẹn: ai được đặt "đến", ai được xoá (khớp lib/appointments.ts canSetVisitStatus) ──
-- Tên bắt đầu "clinic_appointments_visit" → chạy SAU clinic_appointments_sync_checked_in (trigger chạy theo tên).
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
  if auth.uid() is null or public.is_admin() then return new; end if;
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

drop trigger if exists clinic_appointments_visit_guard on public.clinic_appointments;
create trigger clinic_appointments_visit_guard before insert or update on public.clinic_appointments
  for each row execute function public.clinic_appointments_visit_guard();

-- ── 4. Tour thật: chỉ quản trị viên đổi Loại / số lần / cờ dự kiến; trả tour không kèm thay đổi khác ──
create or replace function public.tours_staff_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tech boolean;
begin
  if v_uid is null or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.technician_id is not null then
      raise exception 'tour_master_locked' using errcode = '42501';
    end if;
    return new;
  end if;

  -- Loại + số lần quyết định tỷ lệ công. Tour dự kiến thì lộ trình vẫn tự tính lại được.
  if not old.planned and (new.service_detail is distinct from old.service_detail
      or new.service_session is distinct from old.service_session or new.planned) then
    raise exception 'tour_master_locked' using errcode = '42501';
  end if;

  select department = 'technician' into v_tech from public.profiles where id = v_uid;

  -- Đổi Master: chỉ nhận tour trống hoặc trả tour của mình — không kèm sửa gì khác.
  if new.technician_id is distinct from old.technician_id then
    if ((old.technician_id is null and new.technician_id = v_uid and coalesce(v_tech, false))
        or (old.technician_id = v_uid and new.technician_id is null))
       and (to_jsonb(new) - 'technician_id' - 'updated_at') = (to_jsonb(old) - 'technician_id' - 'updated_at') then
      return new;
    end if;
    raise exception 'tour_master_locked' using errcode = '42501';
  end if;

  -- Master chỉ sửa tour của chính mình.
  if coalesce(v_tech, false) and old.technician_id is distinct from v_uid then
    raise exception 'tour_master_locked' using errcode = '42501';
  end if;

  -- Không xoá mềm tour đã có Master.
  if new.deleted_at is not null and old.deleted_at is null and old.technician_id is not null then
    raise exception 'tour_master_locked' using errcode = '42501';
  end if;

  return new;
end;
$$;

-- ── 5. Dọn quyền thừa ──
revoke all on public.pancake_ad_lookups from anon, authenticated; -- chỉ server (service key) dùng
-- Bucket cũ "images" (công khai, đang trống, app không dùng): đóng lại.
drop policy if exists images_read on storage.objects;
drop policy if exists images_insert_own on storage.objects;
drop policy if exists images_update_own on storage.objects;
drop policy if exists images_delete_own on storage.objects;
update storage.buckets set public = false where id = 'images';
-- Bảng tạo mới từ nay không tự mở cho trình duyệt: migration tạo bảng phải tự `grant` cho authenticated.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;

-- ── 6. Tài khoản đã khoá ở CRM → khoá luôn đăng nhập (từ nay nút Khoá / Mở khoá tự làm) ──
update auth.users u set banned_until = '2126-01-01' from public.profiles p
where p.id = u.id and p.status = 'banned' and u.banned_until is null;

-- ── Quay lại luật cũ nếu có thao tác thật bị chặn nhầm (bỏ dấu -- rồi chạy) ──
-- drop trigger if exists clinic_appointments_visit_guard on public.clinic_appointments;
-- drop policy if exists customers_update on public.customers;
-- create policy customers_update on public.customers for update to authenticated
--   using ((select public.has_permission('customers.view','customers.edit','customers.delete','appointments.view','appointments.edit','cards.edit')))
--   with check ((select public.has_permission('customers.view','customers.edit','customers.delete','appointments.view','appointments.edit','cards.edit')));
