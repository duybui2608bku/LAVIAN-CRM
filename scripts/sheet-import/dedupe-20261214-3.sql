-- Dọn 3 cặp CRM nhập thiếu phần khách trả trước, chủ dự án duyệt 14/12/2026. Chạy 1 lần; số liệu đã đổi → dừng, không ghi gì.
-- ALIS0059: cọc bị trừ 2 lần → Collagen Lip 2.300.000 → 2.500.000, ghi bù 200.000 (01/12); huỷ SH01729.
-- ALIS0062: sót cọc 29/11 → Hairstroke 6D 1.400.000 → 1.500.000, ghi bù 100.000; huỷ SH01732.
-- BIBIR0066: sót khoản trả 24/11 → Nano Lip 3.500.000 → 4.000.000, ghi bù 500.000; huỷ SH01677 + SH01725.
-- Phương thức: ALIS0059 là 'card' như các khoản cùng thẻ; 2 thẻ kia theo sheet ('cash', sheet luôn mặc định vậy).
-- ALIS0111 / SH01681 giữ cả hai: lần mua khác (25/11 và 13/12).
do $$
declare
  r record;
  v_card uuid;
  v_pay uuid;
begin
  for r in select * from (values
    ('ALIS0059', array['SH01729'], '688e5e9e-e5ba-4a3c-9220-6e2b3ad19a2d'::uuid, 2300000, 200000, 200000, 5000000, 'card', timestamptz '2026-12-01 12:00+07'),
    ('ALIS0062', array['SH01732'], '0724386c-2703-496d-aea3-108d4e94bb0e'::uuid, 1400000, 100000, 0, 1500000, 'cash', timestamptz '2026-11-29 12:00+07'),
    ('BIBIR0066', array['SH01677', 'SH01725'], '5fff609e-763c-4b1a-90a0-5c85edc48688'::uuid, 3500000, 500000, 0, 4500000, 'cash', timestamptz '2026-11-24 12:00+07')
  ) x(crm, sheets, item, gia_cu, thieu, coc, tong, cach, ngay) loop
    select id into v_card from public.treatment_cards
    where code = r.crm and sheet_ref is null and cancelled_at is null and refunded_at is null
      and deposit_used = r.coc and voucher_amount = 0 for update;
    if not found then raise exception 'Thẻ % đã đổi, dừng lại', r.crm; end if;
    perform 1 from public.treatment_cards where code = any (r.sheets) for update;
    if (select count(*) from public.treatment_cards s join public.treatment_cards c on c.id = v_card and c.customer_id = s.customer_id
        where s.code = any (r.sheets) and s.sheet_ref is not null and s.cancelled_at is null and s.refunded_at is null) <> cardinality(r.sheets)
      or (select sum(p.amount) from public.treatment_card_payments p join public.treatment_cards s on s.id = p.card_id where s.code = any (r.sheets)) <> r.tong
      or (select sum(price) from public.treatment_card_items where card_id = v_card) <> r.tong - r.thieu
      or (select sum(amount) from public.treatment_card_payments where card_id = v_card) <> r.tong - r.thieu - r.coc
      or exists (select 1 from public.tours t join public.treatment_card_items i on i.id = t.card_item_id
                 join public.treatment_cards s on s.id = i.card_id where s.code = any (r.sheets)) then
      raise exception 'Cặp % không còn khớp, dừng lại', r.crm;
    end if;

    update public.treatment_card_items set price = r.gia_cu + r.thieu
    where id = r.item and card_id = v_card and price = r.gia_cu and refunded_at is null;
    if not found then raise exception 'Dịch vụ của % đã đổi, dừng lại', r.crm; end if;

    insert into public.treatment_card_payments (card_id, amount, method, note)
    values (v_card, r.thieu, r.cach, 'Ghi bù 14/12/2026 theo thẻ sheet ' || array_to_string(r.sheets, ', ')) returning id into v_pay;
    update public.treatment_card_payments set paid_at = r.ngay where id = v_pay; -- trigger luôn đặt giờ hiện tại khi thêm

    if (select sum(price) from public.treatment_card_items where card_id = v_card) <> r.tong
      or (select sum(amount) from public.treatment_card_payments where card_id = v_card) + r.coc <> r.tong then
      raise exception 'Thẻ % chưa khớp sau khi sửa, dừng lại', r.crm;
    end if;
    update public.treatment_cards
    set cancelled_at = now(), note = concat_ws(E'\n', nullif(note, ''), 'Trùng thẻ CRM ' || r.crm || ', huỷ 14/12/2026')
    where code = any (r.sheets);
  end loop;
end $$;
