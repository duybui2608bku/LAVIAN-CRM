-- Dọn thẻ nhập trùng (openspec/changes/sheet-card-adoption, việc 3.1). Chạy 1 lần, 14/12/2026.
-- Luật đã chốt: khách có cả thẻ CRM và thẻ Google Sheet cho cùng lần mua → giữ thẻ CRM, HUỶ thẻ sheet (không xoá dòng).
-- Chỉ đụng cặp khớp tuyệt đối: cùng khách, cùng tổng tiền, (đã thu + cọc dùng) bằng nhau, cách nhau ≤ 25 ngày,
-- khách chỉ có đúng 1 thẻ sheet trong khoảng đó. Cặp lệch số để người xem tay.
-- Sai số lượng hoặc thẻ đã đổi so với lúc kiểm → dừng, không ghi gì.
do $$
declare
  v_pairs constant text[][] := array[
    ['ALIS0058','SH01728'],['ALIS0063','SH01733'],['ALIS0068','SH01736'],['ALIS0069','SH01737'],
    ['ALIS0070','SH01738'],['ALIS0071','SH01739'],['ALIS0072','SH01740'],['ALIS0073','SH01741'],
    ['ALIS0076','SH01963'],['ALIS0081','SH01742'],['ALIS0083','SH01964'],['ALIS0084','SH01752'],
    ['ALIS0085','SH01753'],['ALIS0087','SH01754'],['ALIS0088','SH01755'],['ALIS0089','SH01756'],
    ['ALIS0092','SH01757'],['ALIS0093','SH01743'],['ALIS0094','SH01744'],['ALIS0097','SH01746'],
    ['ALIS0099','SH01745'],['BIBIR0056','SH01727'],['BIBIR0060','SH01730'],['BIBIR0067','SH01735']];
  p text[];
  v_sheet uuid;
begin
  foreach p slice 1 in array v_pairs loop
    select s.id into v_sheet
    from public.treatment_cards s
    join public.treatment_cards c on c.customer_id = s.customer_id and c.code = p[1]
    where s.code = p[2] and s.sheet_ref is not null and c.sheet_ref is null
      and s.cancelled_at is null and c.cancelled_at is null and s.refunded_at is null and c.refunded_at is null
      and abs(c.created_at::date - s.created_at::date) <= 25
      and (select sum(price) from public.treatment_card_items where card_id = s.id)
        = (select sum(price) from public.treatment_card_items where card_id = c.id)
      and (select coalesce(sum(amount), 0) from public.treatment_card_payments where card_id = s.id) + s.deposit_used
        = (select coalesce(sum(amount), 0) from public.treatment_card_payments where card_id = c.id) + c.deposit_used
      and not exists (select 1 from public.tours t join public.treatment_card_items i on i.id = t.card_item_id where i.card_id = s.id)
    for update of s;
    if not found then raise exception 'Cặp % / % không còn khớp, dừng lại', p[1], p[2]; end if;

    update public.treatment_cards
    set cancelled_at = now(), note = concat_ws(E'\n', nullif(note, ''), 'Trùng thẻ CRM ' || p[1] || ', huỷ 14/12/2026')
    where id = v_sheet;
  end loop;
end $$;

-- Khôi phục (khi huỷ nhầm) — thêm điều kiện code nếu chỉ lấy lại vài thẻ:
--   begin;
--   alter table public.treatment_cards disable trigger treatment_cards_guard; -- guard chặn sửa thẻ đã huỷ
--   update public.treatment_cards set cancelled_at = null
--   where sheet_ref is not null and note like '%Trùng thẻ CRM %, huỷ 14/12/2026';
--   alter table public.treatment_cards enable trigger treatment_cards_guard;
--   commit;
