-- ============================================================================
-- Migration: Tính giá dòng thẻ (net_price) nhanh hơn — LAVIAN-CRM (openspec lean-queries)
-- Copy toàn bộ file vào Supabase SQL Editor, chạy 1 lần. Chạy lại an toàn. Không cần deploy code, chạy trước hay sau đều được.
-- Phụ thuộc (đã chạy): 20261221100000_vip_net_price_split.sql.
--
-- Trang Tour, Thẻ, Lịch hẹn, Lịch sử tour gọi hàm này cho TỪNG tour. Bản `language sql` lập kế hoạch lại câu lệnh nhiều lần;
-- plpgsql giữ kế hoạch trong phiên. Đo 285 tour trên DB thật: ~98 ms → ~36 ms.
-- Công thức, quyền, kết quả GIỮ NGUYÊN — chỉ đổi ngôn ngữ hàm. Muốn quay lại: chạy lại file 20261221100000.
-- ============================================================================

create or replace function public.net_price(i public.treatment_card_items)
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('cards.view', 'cards.edit', 'cards.delete', 'tour.view', 'tour.edit', 'tour.delete', 'reports.view') then
    return null;
  end if;
  return (
    select case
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
  );
end;
$$;

revoke execute on function public.net_price(public.treatment_card_items) from public, anon;
grant execute on function public.net_price(public.treatment_card_items) to authenticated;
