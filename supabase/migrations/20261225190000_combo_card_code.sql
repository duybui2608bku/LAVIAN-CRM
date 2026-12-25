-- ============================================================================
-- Migration: Thẻ combo (có cả Mày lẫn Môi) mang mã CB + số — LAVIAN-CRM (openspec combo-card-code)
-- Copy toàn bộ file vào Supabase SQL Editor, chạy 1 lần. Chạy lại an toàn. Không phụ thuộc deploy code.
-- Phụ thuộc (đã chạy): 20261123160000_card_code_refund_delete.sql, 20261212140000_sheet_card_adopt.sql.
--
-- Trước đây mã lấy theo dịch vụ giá cao nhất: thẻ mày + môi mang mã ALIS… hoặc BIBIR…, nhìn không biết là combo.
--   1. card_code_prefix_of: thẻ có DV nhóm `alis` VÀ DV nhóm `bibir` → 'CB'; còn lại theo DV chính như cũ.
--   2. create_treatment_card: đặt mã CB ngay lúc bán (thông báo "tạo thẻ" lấy mã lúc này).
--   3. Trigger: bán thêm môi / mày vào thẻ → đổi sang CB; gỡ DV làm thẻ hết là combo → về mã DV chính.
--   4. Đổi mã thẻ combo đã bán, giữ nguyên số (ALIS0157 → CB0157).
-- Không đổi mã: thẻ từ sheet (SH…), thẻ đã huỷ / đã hoàn (đang khoá).
-- ============================================================================

-- 1. Tiền tố mã từ các dịch vụ của thẻ ------------------------------------------------------------------
create or replace function public.card_code_prefix_of(p_card_id uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when bool_or(s.group_id = 'alis') and bool_or(s.group_id = 'bibir') then 'CB'
    else coalesce(public.card_code_prefix((array_agg(s.group_id order by s.tourable desc, i.price desc, i.created_at))[1]), 'LV')
  end
  from public.treatment_card_items i join public.services s on s.id = i.service_id
  where i.card_id = p_card_id;
$$;
revoke execute on function public.card_code_prefix_of(uuid) from public, anon, authenticated;

-- 2. RPC tạo thẻ: chỉ đổi đoạn tính v_prefix, phần còn lại giữ nguyên bản đang chạy -----------------------------
create or replace function public.create_treatment_card(
  p_customer_id uuid, p_appointment_id uuid, p_items jsonb, p_note text default '', p_voucher text default null
) returns public.treatment_cards
language plpgsql
security definer
set search_path = public
as $$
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

  if v_code is not null then
    v_voucher := least(public.check_card_voucher(p_customer_id, v_code), v_total);
  end if;

  -- Có cả mày lẫn môi = combo → CB; còn lại theo DV chính (tạo tour, giá cao nhất).
  select case
    when bool_or(s.group_id = 'alis') and bool_or(s.group_id = 'bibir') then 'CB'
    else public.card_code_prefix((array_agg(s.group_id order by s.tourable desc, x.price desc))[1])
  end into v_prefix
  from jsonb_to_recordset(p_items) as x(service_id uuid, price bigint)
  join public.services s on s.id = x.service_id;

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
$$;
revoke execute on function public.create_treatment_card(uuid, uuid, jsonb, text, text) from public, anon;
grant execute on function public.create_treatment_card(uuid, uuid, jsonb, text, text) to authenticated;

-- 3. Thêm / gỡ dịch vụ ----------------------------------------------------------------------------------
-- Chỉ đổi khi thẻ vừa thành combo hoặc vừa hết là combo; mã thẻ thường không bao giờ tự đổi (khách giữ bản in).
-- Đổi dịch vụ chỉ được trong cùng nhóm nên không cần bắt UPDATE.
create or replace function public.treatment_card_items_combo_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_card uuid := case when tg_op = 'DELETE' then old.card_id else new.card_id end;
  v_prefix text := public.card_code_prefix_of(v_card);
begin
  update public.treatment_cards c
  set code = v_prefix || substring(c.code from '[0-9]+$')
  where c.id = v_card and (c.code ~ '^CB[0-9]+$') <> (v_prefix = 'CB')
    and c.code !~ '^SH' and c.sheet_ref is null and c.cancelled_at is null and c.refunded_at is null;
  return null;
end;
$$;
revoke execute on function public.treatment_card_items_combo_code() from public, anon, authenticated;

drop trigger if exists treatment_card_items_combo_code on public.treatment_card_items;
create trigger treatment_card_items_combo_code
  after insert or delete on public.treatment_card_items
  for each row execute function public.treatment_card_items_combo_code();

-- 4. Thẻ combo đã bán -----------------------------------------------------------------------------------
update public.treatment_cards c
set code = 'CB' || substring(c.code from '[0-9]+$')
where c.code !~ '^(CB|SH)' and c.sheet_ref is null and c.cancelled_at is null and c.refunded_at is null
  and public.card_code_prefix_of(c.id) = 'CB';

-- Kiểm tra sau khi chạy: mọi thẻ combo đang dùng phải hiện mã CB.
select c.code, c.created_at::date as ngay_ban from public.treatment_cards c where c.code ~ '^CB' order by c.code;
