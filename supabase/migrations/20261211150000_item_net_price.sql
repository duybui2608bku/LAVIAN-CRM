-- ============================================================================
-- Migration: Giá dòng thẻ sau voucher (net_price) — công Master / Hoá đơn tour trừ voucher — LAVIAN-CRM (openspec tour-net-price)
-- Copy toàn bộ file vào Supabase SQL Editor, chạy 1 lần. Chạy lại an toàn.
-- Phụ thuộc (đã chạy): 20261202150000_lead_voucher.sql (treatment_cards.voucher_amount), 20261202120000_card_item_upsale.sql.
-- CHẠY TRƯỚC khi deploy code: trang Tour / Lịch sử tour select `treatment_card_items(net_price)`.
--
-- Voucher giảm ở cấp thẻ (vd thẻ ALIS0074: Shading 1.500.000 − voucher 500.000 → khách trả 1.000.000) nhưng tour chỉ đọc
-- giá dòng thẻ → công Master tính trên giá chưa giảm. net_price = giá dòng − phần voucher chia theo tỷ lệ giá các dòng
-- bán lúc tạo thẻ (DV upsale bán sau không được giảm → giữ nguyên giá).
-- Computed field PostgREST: select `treatment_card_items(net_price)` như một cột.
-- security definer: Master đọc được dòng thẻ (tour.view) nhưng có thể không đọc được treatment_cards → tự kiểm quyền
-- giống policy treatment_card_items_read, không có quyền trả null.
-- ============================================================================

create or replace function public.net_price(i public.treatment_card_items)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when not public.has_permission('cards.view', 'cards.edit', 'cards.delete', 'tour.view', 'tour.edit', 'tour.delete', 'reports.view')
      then null
    when i.is_upsale or c.voucher_amount = 0 then i.price
    else greatest(0, i.price - coalesce(round(c.voucher_amount::numeric * i.price
      / nullif((select sum(x.price) from public.treatment_card_items x where x.card_id = i.card_id and not x.is_upsale), 0)), 0))::bigint
  end
  from public.treatment_cards c
  where c.id = i.card_id
$$;

comment on function public.net_price(public.treatment_card_items) is
  'Giá dòng thẻ sau khi chia voucher của thẻ theo tỷ lệ giá các dòng không upsale — dùng cho Hoá đơn tour + công Master';

revoke execute on function public.net_price(public.treatment_card_items) from public, anon;
grant execute on function public.net_price(public.treatment_card_items) to authenticated;
