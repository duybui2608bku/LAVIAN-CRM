-- ============================================================================
-- Migration: Bỏ quy tắc "Thẻ Mày hoặc thẻ Môi" — mọi thẻ bán được cả vùng Mày lẫn Môi — LAVIAN-CRM (openspec card-any-areas)
-- Copy toàn bộ file vào Supabase SQL Editor, chạy 1 lần. Chạy lại an toàn.
-- Phụ thuộc (đã chạy): 20261210180000_vip_card_two_areas.sql (bản trigger trước, ngoại lệ VIP).
-- CHẠY TRƯỚC khi deploy code: code mới không chặn ở drawer / server nữa, trigger cũ sẽ báo lỗi card_area_taken.
--
-- Còn giữ: chặn thẻ huỷ / hoàn (card_cancelled) và mỗi nhóm 1 DV tạo tour (service_group_taken).
-- ============================================================================

create or replace function public.treatment_card_items_group_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group text;
begin
  -- Khoá thẻ: 2 người thêm DV cùng lúc không cùng lọt.
  perform 1 from public.treatment_cards
  where id = new.card_id and cancelled_at is null and refunded_at is null for update;
  if not found then
    raise exception 'card_cancelled' using errcode = 'P0001';
  end if;
  select group_id into v_group from public.services where id = new.service_id and tourable;
  if v_group is null then
    return new; -- dòng phụ: không giới hạn
  end if;
  if exists (
    select 1 from public.treatment_card_items i
    join public.services s on s.id = i.service_id
    where i.card_id = new.card_id and i.refunded_at is null and s.tourable and s.group_id = v_group
  ) then
    raise exception 'service_group_taken' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.treatment_card_items_group_guard() from public, anon, authenticated;
