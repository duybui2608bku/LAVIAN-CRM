-- "Dùng tiếp thẻ này": chuyển 1 thẻ Google Sheet cũ thành thẻ CRM để làm tiếp, không phải nhập lại
-- (openspec/changes/sheet-card-adoption). Không phụ thuộc file khác. Chạy lại an toàn. Không đổi dữ liệu có sẵn.
--
-- 1. sheet_card_readonly: cho đúng thẻ đang được adopt_sheet_card() chuyển đi qua; chặn thêm XOÁ dịch vụ / khoản thu.
-- 2. adopt_sheet_card(p_card_id): xoá sheet_ref (giữ mã, dịch vụ, khoản thu, ngày thu), cọc đã tính trong thẻ
--    ("Sheet: Dp") trừ khỏi cọc chưa dùng của khách để thẻ sau không trừ lại. Gọi lần 2: không làm gì.

create or replace function public.sheet_card_readonly()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_card uuid;
begin
  if tg_table_name = 'treatment_cards' then
    -- Cờ chỉ sống trong transaction của adopt_sheet_card và chỉ cho đúng thẻ đó.
    if old.sheet_ref is not null and current_setting('app.adopt_sheet_card', true) is distinct from old.id::text and (
         new.refunded_at is distinct from old.refunded_at
      or new.refund_requested_at is distinct from old.refund_requested_at
      or new.deposit_used is distinct from old.deposit_used
      or new.voucher_amount is distinct from old.voucher_amount
      or new.customer_id is distinct from old.customer_id
      or new.sheet_ref is distinct from old.sheet_ref) then
      raise exception 'sheet_card_readonly' using errcode = 'P0001';
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    v_card := old.card_id; -- chỉ gắn cho dịch vụ + khoản thu
  elsif tg_table_name = 'tours' then
    if new.card_item_id is null then return new; end if;
    select i.card_id into v_card from public.treatment_card_items i where i.id = new.card_item_id;
  else
    v_card := new.card_id;
  end if;
  if exists (select 1 from public.treatment_cards c where c.id = v_card and c.sheet_ref is not null) then
    raise exception 'sheet_card_readonly' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists treatment_card_items_sheet_readonly on public.treatment_card_items;
create trigger treatment_card_items_sheet_readonly before insert or update or delete on public.treatment_card_items
  for each row execute function public.sheet_card_readonly();

drop trigger if exists treatment_card_payments_sheet_readonly on public.treatment_card_payments;
create trigger treatment_card_payments_sheet_readonly before insert or update or delete on public.treatment_card_payments
  for each row execute function public.sheet_card_readonly();

create or replace function public.adopt_sheet_card(p_card_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer uuid;
  v_ref text;
  v_cancelled timestamptz;
  v_deposit bigint;
  v_used bigint;
  v_dp bigint;
begin
  if not public.has_permission('cards.edit') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select customer_id into v_customer from public.treatment_cards where id = p_card_id;
  if not found then raise exception 'card_cancelled' using errcode = 'P0001'; end if;
  -- Khoá khách trước, thẻ sau: cùng thứ tự với create_treatment_card.
  select coalesce(deposit_amount, 0)::bigint into v_deposit from public.customers where id = v_customer for update;
  select sheet_ref, cancelled_at into v_ref, v_cancelled from public.treatment_cards where id = p_card_id for update;
  if v_cancelled is not null then raise exception 'card_cancelled' using errcode = 'P0001'; end if;
  if v_ref is null then return; end if; -- đã là thẻ CRM (người khác vừa chuyển)

  select coalesce(sum(amount), 0) into v_dp
  from public.treatment_card_payments where card_id = p_card_id and note = 'Sheet: Dp';
  select coalesce(sum(deposit_used), 0) into v_used
  from public.treatment_cards where customer_id = v_customer and cancelled_at is null;
  v_dp := least(v_dp, v_deposit - v_used); -- chỉ bỏ phần cọc chưa dùng

  perform set_config('app.adopt_sheet_card', p_card_id::text, true);
  update public.treatment_cards set sheet_ref = null, note = concat_ws(E'\n', nullif(note, ''), 'Sheet: ' || v_ref)
  where id = p_card_id;
  perform set_config('app.adopt_sheet_card', '', true);

  if v_dp > 0 then
    update public.customers set deposit_amount = v_deposit - v_dp where id = v_customer;
  end if;
end;
$$;

revoke execute on function public.adopt_sheet_card(uuid) from public, anon;
grant execute on function public.adopt_sheet_card(uuid) to authenticated;
