-- ============================================================================
-- Migration: Nâng cấp dịch vụ khi Master đã nhận tour (OpenSpec: upgrade-after-claim) — LAVIAN-CRM
-- Copy toàn bộ file vào Supabase SQL Editor, chạy 1 lần. Chạy lại an toàn. Chạy TRƯỚC khi deploy code.
-- Thứ tự: SAU 20261215100000_card_item_change.sql.
--
-- Nội dung: RPC update_treatment_card_item — Master đã nhận tour, chưa xác nhận: cho đổi sang DV khác giá cao hơn.
--   Tour đã xác nhận: chặn (item_confirmed). Các luật khác giữ nguyên.
-- ============================================================================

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
  if exists (select 1 from public.tours where card_item_id = p_item_id and deleted_at is null and confirmed_at is not null) then
    raise exception 'item_confirmed' using errcode = 'P0001';
  end if;
  -- Master đã nhận tour: chỉ nâng cấp (DV khác, giá cao hơn).
  if (p_service_id is not distinct from v_item.service_id or p_price is null or p_price <= v_item.price)
     and exists (select 1 from public.tours where card_item_id = p_item_id and deleted_at is null and technician_id is not null) then
    raise exception 'item_upgrade_only' using errcode = 'P0001';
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
