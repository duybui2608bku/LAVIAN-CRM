-- ============================================================================
-- Migration: Đổi dịch vụ / giá của dòng thẻ sau khi bán (OpenSpec: card-item-change) — LAVIAN-CRM
-- Copy toàn bộ file vào Supabase SQL Editor, chạy 1 lần. Chạy lại an toàn. Chạy TRƯỚC khi deploy code.
-- Thứ tự: SAU 20261212140000_sheet_card_adopt.sql và bản tours_card_guard mới nhất.
--
-- Nội dung:
--   1. tours_card_guard: cho RPC bên dưới đổi dịch vụ của tour (mọi đường khác vẫn chặn như cũ).
--   2. RPC update_treatment_card_item: đổi dịch vụ (cùng nhóm, cùng loại) + giá, đến khi Master nhận tour.
-- ============================================================================

-- 1. Guard tour ------------------------------------------------------------------------------------
create or replace function public.tours_card_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v record;
begin
  if new.card_item_id is null then
    if tg_op = 'UPDATE' and old.card_item_id is not null and not public.is_admin() then
      raise exception 'tour_card_locked' using errcode = '42501';
    end if;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    -- Cờ app.change_card_item: chỉ sống trong transaction của update_treatment_card_item, chỉ cho đúng dòng đó.
    if not public.is_admin() and current_setting('app.change_card_item', true) is distinct from new.card_item_id::text and (
      new.card_item_id is distinct from old.card_item_id
      or new.customer_id is distinct from old.customer_id
      or new.service_id is distinct from old.service_id
    ) then
      raise exception 'tour_card_locked' using errcode = '42501';
    end if;
    -- Nhận / gán Master: thẻ hoặc dòng DV đã huỷ / hoàn → chặn (cả admin).
    if new.technician_id is not null and old.technician_id is null and exists (
      select 1 from public.treatment_card_items i join public.treatment_cards c on c.id = i.card_id
      where i.id = new.card_item_id
        and (c.cancelled_at is not null or c.refunded_at is not null or i.refunded_at is not null)
    ) then
      raise exception 'card_cancelled' using errcode = 'P0001';
    end if;
    if new.card_item_id = old.card_item_id and new.customer_id = old.customer_id and new.service_id = old.service_id then
      return new;
    end if;
  end if;
  select c.customer_id, c.cancelled_at, c.refunded_at as card_refunded_at, i.service_id, i.refunded_at into v
  from public.treatment_card_items i join public.treatment_cards c on c.id = i.card_id
  where i.id = new.card_item_id
  for update of i;
  if not found or v.cancelled_at is not null or v.card_refunded_at is not null or v.refunded_at is not null
     or v.customer_id is distinct from new.customer_id or v.service_id is distinct from new.service_id then
    raise exception 'tour_card_mismatch' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.tours_card_guard() from public, anon, authenticated;

-- 2. RPC đổi dịch vụ / giá -------------------------------------------------------------------------
create or replace function public.update_treatment_card_item(p_item_id uuid, p_service_id uuid, p_price bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_card public.treatment_cards;
  v_item public.treatment_card_items;
  v_old public.services;
  v_new public.services;
begin
  if not public.has_permission('cards.edit') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  -- Khoá thẻ trước: thu tiền, thêm / xoá DV của thẻ này phải chờ.
  select c.* into v_card from public.treatment_cards c
  where c.id = (select i.card_id from public.treatment_card_items i where i.id = p_item_id)
    and c.cancelled_at is null and c.refunded_at is null
  for update;
  if not found then raise exception 'card_cancelled' using errcode = 'P0001'; end if;
  if v_card.refund_requested_at is not null then raise exception 'refund_pending' using errcode = 'P0001'; end if;
  select * into v_item from public.treatment_card_items where id = p_item_id and refunded_at is null;
  if not found then raise exception 'item_refunded' using errcode = 'P0001'; end if;

  -- Khoá tour: Master bấm nhận cùng lúc thì một bên phải chờ.
  perform 1 from public.tours where card_item_id = p_item_id and deleted_at is null for update;
  if exists (select 1 from public.tours where card_item_id = p_item_id and deleted_at is null
             and (technician_id is not null or confirmed_at is not null)) then
    raise exception 'item_claimed' using errcode = 'P0001';
  end if;

  if p_service_id is distinct from v_item.service_id then
    -- Cùng nhóm + cùng loại (khớp swappable ở lib/cards.ts) → loại tour và lộ trình không đổi.
    select * into v_old from public.services where id = v_item.service_id;
    select * into v_new from public.services where id = p_service_id and is_active;
    if not found or v_new.group_id <> v_old.group_id or v_new.tourable <> v_old.tourable
       or (v_new.name ~* 'plasma') <> (v_old.name ~* 'plasma') then
      raise exception 'service_not_swappable' using errcode = 'P0001';
    end if;
  end if;

  if p_price is null or p_price < 0 then raise exception 'price_invalid' using errcode = 'P0001'; end if;
  -- Giảm giá: Giá trị mới (sau voucher) không thấp hơn tiền đã nhận.
  if p_price < v_item.price and
     (select sum(i.price - coalesce(i.refund_amount, 0)) from public.treatment_card_items i where i.card_id = v_card.id)
       - v_item.price + p_price - v_card.voucher_amount
     < v_card.deposit_used + (select coalesce(sum(p.amount), 0) from public.treatment_card_payments p where p.card_id = v_card.id) then
    raise exception 'value_below_paid' using errcode = 'P0001';
  end if;

  update public.treatment_card_items set service_id = p_service_id, price = p_price where id = p_item_id;
  if p_service_id <> v_item.service_id then
    perform set_config('app.change_card_item', p_item_id::text, true);
    update public.tours set service_id = p_service_id where card_item_id = p_item_id and deleted_at is null;
    perform set_config('app.change_card_item', '', true);
  end if;
end;
$$;
revoke execute on function public.update_treatment_card_item(uuid, uuid, bigint) from public, anon;
grant execute on function public.update_treatment_card_item(uuid, uuid, bigint) to authenticated;
