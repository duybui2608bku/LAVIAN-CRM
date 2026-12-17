-- Dọn 2 cặp còn lại sau dedupe-20261214.sql, chủ dự án duyệt 14/12/2026. Chạy 1 lần; số liệu đã đổi → dừng, không ghi gì.
-- ALIS0064: ghi khoản thu 10.000.000 theo SH01962 (ngày 01/12), rồi huỷ SH01962.
-- ALIS0065: huỷ SH01724 (1.000.000) + SH01726 (500.000), CRM đã ghi đủ 1.500.000.
do $$
declare
  r record;
  v_card uuid;
  v_pay uuid;
  v_paid timestamptz;
begin
  for r in select * from (values ('ALIS0064', array['SH01962'], 10000000), ('ALIS0065', array['SH01724', 'SH01726'], 1500000)) x(crm, sheets, tien) loop
    select id into v_card from public.treatment_cards
    where code = r.crm and sheet_ref is null and cancelled_at is null and refunded_at is null and deposit_used = 0 for update;
    if not found then raise exception 'Thẻ % đã đổi, dừng lại', r.crm; end if;
    perform 1 from public.treatment_cards where code = any (r.sheets) for update;
    if (select count(*) from public.treatment_cards s join public.treatment_cards c on c.id = v_card and c.customer_id = s.customer_id
        where s.code = any (r.sheets) and s.sheet_ref is not null and s.cancelled_at is null and s.refunded_at is null) <> cardinality(r.sheets)
      or (select sum(p.amount) from public.treatment_card_payments p join public.treatment_cards s on s.id = p.card_id where s.code = any (r.sheets)) <> r.tien
      or (select sum(price) from public.treatment_card_items where card_id = v_card) <> r.tien
      or exists (select 1 from public.tours t join public.treatment_card_items i on i.id = t.card_item_id
                 join public.treatment_cards s on s.id = i.card_id where s.code = any (r.sheets)) then
      raise exception 'Cặp % không còn khớp, dừng lại', r.crm;
    end if;

    if r.crm = 'ALIS0064' then
      if exists (select 1 from public.treatment_card_payments where card_id = v_card) then raise exception 'ALIS0064 đã có khoản thu, dừng lại'; end if;
      select min(p.paid_at) into v_paid from public.treatment_card_payments p join public.treatment_cards s on s.id = p.card_id where s.code = any (r.sheets);
      insert into public.treatment_card_payments (card_id, amount, method, note)
      values (v_card, r.tien, 'cash', 'Ghi bù 14/12/2026 theo thẻ sheet SH01962') returning id into v_pay;
      update public.treatment_card_payments set paid_at = v_paid where id = v_pay; -- trigger luôn đặt giờ hiện tại khi thêm
    end if;

    if (select coalesce(sum(amount), 0) from public.treatment_card_payments where card_id = v_card) <> r.tien then
      raise exception 'Thẻ % chưa thu đủ, dừng lại', r.crm;
    end if;
    update public.treatment_cards
    set cancelled_at = now(), note = concat_ws(E'\n', nullif(note, ''), 'Trùng thẻ CRM ' || r.crm || ', huỷ 14/12/2026')
    where code = any (r.sheets);
  end loop;
end $$;
