-- ============================================================================
-- Migration: Thẻ VIP mày + môi tự chia đôi giá khi tính Hoá đơn tour + công Master — LAVIAN-CRM (openspec vip-card-auto-split)
-- Copy toàn bộ file vào Supabase SQL Editor, chạy 1 lần. Chạy lại an toàn. Không cần deploy code.
-- Phụ thuộc (đã chạy): 20261211150000_item_net_price.sql.
--
-- Gói VIP bán chung 1 giá: Sales ghi hết tiền vào VIP mày, Nano / Collagen Lip = 0 → Master làm môi không có công.
--   1. Thẻ CRM có VIP mày + DV môi (nhóm bibir), ĐÚNG 1 dòng giá 0 → giá sau voucher của cặp chia đôi.
--      Cả 2 dòng có giá → giữ nguyên (muốn chia khác 50/50 thì ghi giá 2 dòng).
--   2. Voucher khi mọi dòng gốc giá 0 (dòng có giá thêm sau): chia theo mọi dòng, trước đây bị bỏ qua.
-- Chỉ đổi cách tính, không sửa giá dòng thẻ, tổng thẻ hay công nợ.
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
    when pair.id is null then n.net
    when i.price = 0 then n.net / 2
    else n.net - n.net / 2 -- số lẻ: dòng có giá giữ phần dư
  end
  from public.treatment_cards c
  -- Dòng còn lại của cặp VIP mày + môi (mỗi nhóm chỉ 1 DV tạo tour → tối đa 1 dòng).
  left join lateral (
    select x.id, x.price, x.is_upsale
    from public.treatment_card_items x
    join public.services sx on sx.id = x.service_id
    join public.services si on si.id = i.service_id
    where x.card_id = i.card_id and x.id <> i.id and c.sheet_ref is null
      and x.refunded_at is null and i.refunded_at is null
      and sx.tourable and si.tourable
      and (x.price = 0) <> (i.price = 0)
      and ((si.group_id = 'alis' and si.name ilike 'VIP%' and sx.group_id = 'bibir')
        or (sx.group_id = 'alis' and sx.name ilike 'VIP%' and si.group_id = 'bibir'))
    limit 1
  ) pair on true
  -- Dòng mang tiền: chính nó, hoặc dòng kia khi dòng này giá 0.
  cross join lateral (
    select case when pair.id is not null and i.price = 0 then pair.price else i.price end as price,
           case when pair.id is not null and i.price = 0 then pair.is_upsale else i.is_upsale end as is_upsale
  ) p
  cross join lateral (
    select coalesce(sum(x.price) filter (where not x.is_upsale), 0) as base, coalesce(sum(x.price), 0) as total
    from public.treatment_card_items x where x.card_id = i.card_id
  ) t
  cross join lateral (
    select case
      when c.voucher_amount = 0 or (p.is_upsale and t.base > 0) then p.price
      else greatest(0, p.price - coalesce(round(c.voucher_amount::numeric * p.price
        / nullif(case when t.base > 0 then t.base else t.total end, 0)), 0))::bigint
    end as net
  ) n
  where c.id = i.card_id
$$;

comment on function public.net_price(public.treatment_card_items) is
  'Giá dòng thẻ sau voucher; cặp VIP mày + môi có 1 dòng giá 0 thì chia đôi — dùng cho Hoá đơn tour + công Master';

revoke execute on function public.net_price(public.treatment_card_items) from public, anon;
grant execute on function public.net_price(public.treatment_card_items) to authenticated;
