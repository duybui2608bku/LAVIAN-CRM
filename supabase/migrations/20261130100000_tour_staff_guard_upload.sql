-- ============================================================================
-- Mục đích (openspec security-hardening-tour-upload, 30/11/2026):
--   1. Trigger tours_staff_guard: DB chặn non-admin đổi Master trái phép (trước đây RLS tours_update chỉ cần
--      tour.edit → Master gọi REST thẳng là cướp được tour người khác / sửa / xoá tour không phải của mình).
--        - Insert: không kèm Master.
--        - Đổi technician_id: chỉ NHẬN (null → chính mình, bộ phận technician, không đổi cột khác)
--          hoặc TRẢ (chính mình → null).
--        - Master (bộ phận technician) chỉ sửa tour của chính mình.
--        - Không xoá mềm tour đã có Master.
--      Admin và service role (auth.uid() null) không bị chặn.
--   2. treatment_card_items: thu hồi quyền update refunded_at / refund_amount / refund_note (app không ghi;
--      hoàn cả thẻ đi qua RPC security definer). Chỉ còn sessions.
--   3. is_admin(): admin bị khoá (status <> 'active') không còn là admin ở RLS / trigger.
-- Thứ tự: SAU 20261127140000_refund_card_unclaimed_tours.sql. Chạy lại an toàn.
-- ============================================================================

-- 1. Guard Master trên tours -------------------------------------------------------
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

  select department = 'technician' into v_tech from public.profiles where id = v_uid;

  -- Đổi Master: chỉ nhận tour trống (không kèm sửa gì khác) hoặc trả tour của mình.
  if new.technician_id is distinct from old.technician_id then
    if old.technician_id is null and new.technician_id = v_uid and coalesce(v_tech, false)
       and (to_jsonb(new) - 'technician_id' - 'claimed_at' - 'updated_at')
         = (to_jsonb(old) - 'technician_id' - 'claimed_at' - 'updated_at') then
      return new;
    end if;
    if old.technician_id = v_uid and new.technician_id is null then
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

revoke execute on function public.tours_staff_guard() from public, anon, authenticated;

drop trigger if exists tours_staff_guard on public.tours;
create trigger tours_staff_guard
  before insert or update on public.tours
  for each row execute function public.tours_staff_guard();

-- 2. Cột hoàn tiền dòng thẻ chỉ ghi qua RPC ----------------------------------------
revoke update (refunded_at, refund_amount, refund_note) on public.treatment_card_items from authenticated;
grant update (sessions) on public.treatment_card_items to authenticated;

-- 3. Admin bị khoá không còn quyền admin ở DB ------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = 'public'
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'active'
  );
$$;

-- Kiểm tra sau khi chạy:
--   select tgname from pg_trigger where tgrelid = 'public.tours'::regclass and tgname = 'tours_staff_guard';
--   select privilege_type, column_name from information_schema.column_privileges
--     where table_name = 'treatment_card_items' and grantee = 'authenticated' and privilege_type = 'UPDATE';  -- chỉ sessions
