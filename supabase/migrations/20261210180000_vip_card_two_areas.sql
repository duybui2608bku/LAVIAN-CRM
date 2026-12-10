-- ============================================================================
-- Migration: Gói VIP được bán cả vùng Mày lẫn vùng Môi trong 1 thẻ — LAVIAN-CRM (openspec vip-card-two-areas)
-- Copy toàn bộ file vào Supabase SQL Editor, chạy 1 lần. Chạy lại an toàn.
-- Phụ thuộc (đã chạy): 20261127120000_card_tour_single_source.sql (bản trigger trước).
-- Deploy code trước hay sau đều được (code mới chỉ nới lỏng khoá ở drawer / server).
--
-- Quy tắc (khớp areaTaken ở lib/cards.ts): thẻ có DV tạo tour chưa hoàn tên bắt đầu "VIP", hoặc DV đang thêm là VIP
-- → KHÔNG chặn lẫn vùng Mày / Môi (card_area_taken). Vẫn chặn thẻ huỷ / hoàn và trùng nhóm (service_group_taken).
-- ============================================================================

create or replace function public.treatment_card_items_group_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group text;
  v_name  text;
  v_area  text;
begin
  -- Khoá thẻ: 2 người thêm DV cùng lúc không cùng lọt.
  perform 1 from public.treatment_cards
  where id = new.card_id and cancelled_at is null and refunded_at is null for update;
  if not found then
    raise exception 'card_cancelled' using errcode = 'P0001';
  end if;
  select group_id, name into v_group, v_name from public.services where id = new.service_id and tourable;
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
  -- Gói VIP (DV đang thêm hoặc DV đã có trong thẻ): được bán cả mày lẫn môi.
  if v_name ilike 'VIP%' or exists (
    select 1 from public.treatment_card_items i
    join public.services s on s.id = i.service_id
    where i.card_id = new.card_id and i.refunded_at is null and s.tourable and s.name ilike 'VIP%'
  ) then
    return new;
  end if;
  -- Vùng chính (khớp AREA / areaTaken ở lib/cards.ts): laser → mày, lips_treatment → môi.
  v_area := case v_group when 'laser' then 'alis' when 'lips_treatment' then 'bibir' else v_group end;
  if v_area in ('alis', 'bibir') and exists (
    select 1 from public.treatment_card_items i
    join public.services s on s.id = i.service_id
    where i.card_id = new.card_id and i.refunded_at is null and s.tourable
      and (case s.group_id when 'laser' then 'alis' when 'lips_treatment' then 'bibir' else s.group_id end) in ('alis', 'bibir')
      and (case s.group_id when 'laser' then 'alis' when 'lips_treatment' then 'bibir' else s.group_id end) <> v_area
  ) then
    raise exception 'card_area_taken' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.treatment_card_items_group_guard() from public, anon, authenticated;
