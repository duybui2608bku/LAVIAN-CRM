-- Voucher lead-form (openspec `lead-voucher`).
-- Tạo khách ở lead-form → khách có 1 mã voucher (customers.voucher_code) chỉ dùng trong ngày tạo (voucher_date, giờ UTC+7).
-- Bán thẻ cho đúng khách đó trong ngày + nhập mã → thẻ giảm 500.000 IDR (treatment_cards.voucher_amount).
-- Voucher là GIẢM GIÁ: Giá trị thẻ = Σ giá DV − voucher_amount (không phải tiền đã thu → không hoàn được).
-- Chạy sau 20261202140000_tour_master_upsell.sql. Chạy lại an toàn.

-- 1) Cột -------------------------------------------------------------------------------------------
alter table public.customers add column if not exists voucher_code text;
alter table public.customers add column if not exists voucher_date date;
create unique index if not exists customers_voucher_code_uidx on public.customers (voucher_code) where voucher_code is not null;

alter table public.treatment_cards add column if not exists voucher_code text;
alter table public.treatment_cards add column if not exists voucher_amount bigint not null default 0;
do $$ begin
  alter table public.treatment_cards add constraint treatment_cards_voucher_amount_check check (voucher_amount >= 0);
exception when duplicate_object then null; end $$;
-- 1 mã chỉ dùng cho 1 thẻ chưa huỷ (huỷ thẻ → dùng lại được).
create unique index if not exists treatment_cards_voucher_code_uidx on public.treatment_cards (voucher_code)
  where voucher_code is not null and cancelled_at is null;

-- 2) Kiểm tra voucher: đúng khách, tạo hôm nay, chưa dùng → số tiền giảm. Dùng cho nút "Áp dụng" + create_treatment_card.
create or replace function public.check_card_voucher(p_customer_id uuid, p_code text)
returns bigint
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_date date;
begin
  if not public.has_permission('cards.edit') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select voucher_date into v_date from public.customers
  where id = p_customer_id and voucher_code = v_code and deleted_at is null;
  if not found then
    raise exception 'voucher_invalid' using errcode = 'P0001';
  end if;
  if v_date is distinct from (now() at time zone 'Asia/Ho_Chi_Minh')::date then
    raise exception 'voucher_expired' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.treatment_cards where voucher_code = v_code and cancelled_at is null) then
    raise exception 'voucher_used' using errcode = 'P0001';
  end if;
  return 500000;
end;
$$;
revoke execute on function public.check_card_voucher(uuid, text) from public, anon;
grant execute on function public.check_card_voucher(uuid, text) to authenticated;

-- 3) Bán thẻ: thêm p_voucher (bỏ bản 4 tham số cũ để không thành 2 overload).
drop function if exists public.create_treatment_card(uuid, uuid, jsonb, text);
create or replace function public.create_treatment_card(p_customer_id uuid, p_appointment_id uuid, p_items jsonb,
  p_note text default '', p_voucher text default null)
returns public.treatment_cards
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_deposit bigint;
  v_used bigint;
  v_total bigint;
  v_voucher bigint := 0;
  v_code text := nullif(upper(btrim(coalesce(p_voucher, ''))), '');
  v_prefix text;
  v_card public.treatment_cards;
begin
  if not public.has_permission('cards.edit') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'card_needs_items' using errcode = 'P0001';
  end if;

  select coalesce(deposit_amount, 0)::bigint into v_deposit
  from public.customers where id = p_customer_id and deleted_at is null for update;
  if not found then raise exception 'customer_not_found' using errcode = 'P0001'; end if;

  if p_appointment_id is not null and not exists (
    select 1 from public.clinic_appointments
    where id = p_appointment_id and customer_id = p_customer_id and deleted_at is null
      and visit_status in ('arrived', 'in_progress', 'done')
  ) then
    raise exception 'appointment_not_arrived' using errcode = 'P0001';
  end if;

  select coalesce(sum(deposit_used), 0) into v_used
  from public.treatment_cards where customer_id = p_customer_id and cancelled_at is null;
  select coalesce(sum(x.price), 0) into v_total from jsonb_to_recordset(p_items) as x(price bigint);

  -- Voucher giảm tối đa bằng tổng DV; cọc trừ tối đa phần còn lại.
  if v_code is not null then
    v_voucher := least(public.check_card_voucher(p_customer_id, v_code), v_total);
  end if;

  select public.card_code_prefix(s.group_id) into v_prefix
  from jsonb_to_recordset(p_items) as x(service_id uuid, price bigint)
  join public.services s on s.id = x.service_id
  order by s.tourable desc, x.price desc
  limit 1;

  insert into public.treatment_cards (code, customer_id, appointment_id, deposit_used, voucher_code, voucher_amount, note, created_by)
  values (coalesce(v_prefix, 'LV') || public.card_code_number(nextval('public.treatment_card_code_seq')),
    p_customer_id, p_appointment_id, least(greatest(v_deposit - v_used, 0), v_total - v_voucher),
    v_code, v_voucher, coalesce(p_note, ''), auth.uid())
  returning * into v_card;

  insert into public.treatment_card_items (card_id, service_id, price, sessions, created_by)
  select v_card.id, x.service_id, x.price, coalesce(x.sessions, 1), auth.uid()
  from jsonb_to_recordset(p_items) as x(service_id uuid, price bigint, sessions smallint);

  update public.customers set stage = 'purchase'
  where id = p_customer_id and stage is distinct from 'purchase';

  return v_card;
end;
$function$;
revoke execute on function public.create_treatment_card(uuid, uuid, jsonb, text, text) from public, anon;
grant execute on function public.create_treatment_card(uuid, uuid, jsonb, text, text) to authenticated;

-- 4) Thu tiền: công nợ = Giá trị (Σ DV − voucher) − cọc trừ − đã thu.
create or replace function public.treatment_card_payments_guard()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_cancelled timestamptz;
  v_refunded  timestamptz;
  v_deposit   bigint;
  v_voucher   bigint;
  v_value     bigint;
  v_paid      bigint;
begin
  new.created_by := auth.uid();
  if not public.is_admin() then
    new.paid_at := now();
  end if;

  select cancelled_at, refunded_at, deposit_used, voucher_amount into v_cancelled, v_refunded, v_deposit, v_voucher
  from public.treatment_cards where id = new.card_id for update;
  if v_cancelled is not null or v_refunded is not null then
    raise exception 'card_cancelled' using errcode = 'P0001';
  end if;

  select coalesce(sum(price - coalesce(refund_amount, 0)), 0) into v_value
  from public.treatment_card_items where card_id = new.card_id;
  select coalesce(sum(amount), 0) into v_paid
  from public.treatment_card_payments where card_id = new.card_id;

  if new.amount > 0 and new.amount > v_value - coalesce(v_voucher, 0) - coalesce(v_deposit, 0) - v_paid then
    raise exception 'payment_over_due' using errcode = 'P0001';
  end if;
  if new.amount < 0 and -new.amount > greatest(v_paid, 0) then
    raise exception 'refund_over_paid' using errcode = 'P0001';
  end if;
  return new;
end;
$function$;
