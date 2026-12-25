-- ============================================================================
-- Migration: Chia lại giá các dịch vụ của thẻ trong một lần lưu (OpenSpec: card-price-split) — LAVIAN-CRM
-- Copy toàn bộ file vào Supabase SQL Editor, chạy 1 lần. Chạy lại an toàn. Chạy TRƯỚC khi deploy code.
-- Phụ thuộc (đã chạy): 20261215100000_card_item_change.sql, 20261225190000_combo_card_code.sql.
--
-- Gói bán chung 1 giá bị nhập hết tiền vào 1 dòng: sửa giá nhiều dòng + thêm dịch vụ còn thiếu cùng lúc,
-- chỉ kiểm tra tổng cuối. Dịch vụ thêm ở đây không phải bán thêm (is_upsale = false).
--   p_prices: [{"id": <dòng thẻ>, "price": <giá mới>}]   p_added: [{"service_id": <dịch vụ>, "price": <giá>}]
-- ============================================================================

create or replace function public.split_treatment_card_prices(p_card_id uuid, p_prices jsonb, p_added jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_card public.treatment_cards;
  v_old bigint;
  v_new bigint;
  v_count int;
begin
  if not public.has_permission('cards.edit') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  -- Khoá thẻ trước: thu tiền, thêm / xoá DV của thẻ này phải chờ.
  select * into v_card from public.treatment_cards
  where id = p_card_id and cancelled_at is null and refunded_at is null
  for update;
  if not found then raise exception 'card_cancelled' using errcode = 'P0001'; end if;
  if v_card.refund_requested_at is not null then raise exception 'refund_pending' using errcode = 'P0001'; end if;

  if exists (select 1 from jsonb_to_recordset(p_prices || p_added) as x(price bigint) where x.price is null or x.price < 0) then
    raise exception 'price_invalid' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_prices) as x(id uuid)
    where not exists (select 1 from public.treatment_card_items i where i.id = x.id and i.card_id = p_card_id and i.refunded_at is null)
  ) then
    raise exception 'item_refunded' using errcode = 'P0001';
  end if;

  -- Dòng đổi giá: khoá tour (Master bấm nhận cùng lúc thì một bên phải chờ), đã có Master thì chặn.
  perform 1 from public.tours t
  where t.deleted_at is null and t.card_item_id in (
    select i.id from public.treatment_card_items i join jsonb_to_recordset(p_prices) as x(id uuid, price bigint) on x.id = i.id
    where x.price <> i.price)
  for update;
  if exists (
    select 1 from public.tours t
    join public.treatment_card_items i on i.id = t.card_item_id
    join jsonb_to_recordset(p_prices) as x(id uuid, price bigint) on x.id = i.id
    where t.deleted_at is null and x.price <> i.price and (t.technician_id is not null or t.confirmed_at is not null)
  ) then
    raise exception 'item_claimed' using errcode = 'P0001';
  end if;

  select sum(price - coalesce(refund_amount, 0)) into v_old from public.treatment_card_items where card_id = p_card_id;

  update public.treatment_card_items i set price = x.price
  from jsonb_to_recordset(p_prices) as x(id uuid, price bigint)
  where i.id = x.id and i.price <> x.price;

  -- Mỗi nhóm 1 DV, đổi mã thẻ combo: trigger của bảng lo.
  insert into public.treatment_card_items (card_id, service_id, sessions, price, created_by, is_upsale)
  select p_card_id, s.id, 1, x.price, auth.uid(), false
  from jsonb_to_recordset(p_added) as x(service_id uuid, price bigint)
  join public.services s on s.id = x.service_id and s.is_active;
  get diagnostics v_count = row_count;
  if v_count <> jsonb_array_length(p_added) then raise exception 'service_inactive' using errcode = 'P0001'; end if;

  -- Tổng cuối: sai thì hoàn tác hết phần trên.
  select sum(price - coalesce(refund_amount, 0)) into v_new from public.treatment_card_items where card_id = p_card_id;
  if v_count > 0 and v_new > v_old then raise exception 'split_over_total' using errcode = 'P0001'; end if;
  if v_new < v_old and v_new - v_card.voucher_amount
     < v_card.deposit_used + (select coalesce(sum(amount), 0) from public.treatment_card_payments where card_id = p_card_id) then
    raise exception 'value_below_paid' using errcode = 'P0001';
  end if;
end;
$$;
revoke execute on function public.split_treatment_card_prices(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.split_treatment_card_prices(uuid, jsonb, jsonb) to authenticated;
