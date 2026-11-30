-- Mục đích (openspec card-refund-approval, 2026-11-30): Hoàn thẻ phải qua admin duyệt.
--   1. treatment_cards: cột yêu cầu hoàn (refund_requested_at / _by, refund_request_amount / _method / _note).
--      Chờ duyệt = refund_requested_at có giá trị và thẻ chưa hoàn / huỷ. Duyệt xong vẫn giữ cột yêu cầu (ai đề nghị).
--   2. RPC request_card_refund: người có cards.edit gửi yêu cầu (≤ Đã thu, mỗi thẻ 1 yêu cầu đang chờ → 'refund_pending').
--   3. refund_treatment_card (hoàn thật — duyệt hoặc admin tự hoàn): chỉ admin.
--   4. Từ chối: admin update các cột yêu cầu về null (grant cột + RLS treatment_cards_cancel đã chỉ cho admin update).
--   5. Thông báo: yêu cầu → admin; từ chối → người yêu cầu; hoàn → admin + Sales bán thẻ + người yêu cầu.
-- Thứ tự chạy: SAU 20261127140000_refund_card_unclaimed_tours.sql và 20261128100000_realtime_notifications.sql.
-- Idempotent — chạy lại an toàn. Dán vào Supabase SQL Editor chạy tay.

-- 1. Cột yêu cầu hoàn ---------------------------------------------------------------------------------------
alter table public.treatment_cards add column if not exists refund_requested_at timestamptz;
alter table public.treatment_cards add column if not exists refund_requested_by uuid references public.profiles(id) on delete set null;
alter table public.treatment_cards add column if not exists refund_request_amount bigint;
alter table public.treatment_cards add column if not exists refund_request_method text;
alter table public.treatment_cards add column if not exists refund_request_note text not null default '';
create index if not exists treatment_cards_refund_requested_by_idx on public.treatment_cards (refund_requested_by);

alter table public.treatment_cards drop constraint if exists treatment_cards_refund_request_check;
alter table public.treatment_cards add constraint treatment_cards_refund_request_check check (
  (refund_request_amount is null or refund_request_amount >= 0)
  and (refund_request_method is null or refund_request_method in ('cash', 'bank', 'card'))
);

-- Từ chối = admin xoá yêu cầu (RLS treatment_cards_cancel: chỉ admin update được).
grant update (refund_requested_at, refund_requested_by, refund_request_amount, refund_request_method, refund_request_note)
  on public.treatment_cards to authenticated;

-- 2. Gửi yêu cầu hoàn ---------------------------------------------------------------------------------------
create or replace function public.request_card_refund(
  p_card_id uuid, p_amount bigint, p_method text, p_note text default ''
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_card record;
  v_paid bigint;
begin
  if not public.has_permission('cards.edit') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select id, deposit_used, cancelled_at, refunded_at, refund_requested_at into v_card
  from public.treatment_cards where id = p_card_id for update;
  if not found or v_card.cancelled_at is not null or v_card.refunded_at is not null then
    raise exception 'card_cancelled' using errcode = 'P0001';
  end if;
  if v_card.refund_requested_at is not null then
    raise exception 'refund_pending' using errcode = 'P0001';
  end if;
  select coalesce(sum(amount), 0) into v_paid from public.treatment_card_payments where card_id = p_card_id;
  if p_amount is null or p_amount < 0 or p_amount > v_card.deposit_used + v_paid then
    raise exception 'refund_over_paid' using errcode = 'P0001';
  end if;

  update public.treatment_cards
  set refund_requested_at = now(), refund_requested_by = auth.uid(), refund_request_amount = p_amount,
      refund_request_method = case when p_amount > 0 then p_method end, refund_request_note = coalesce(p_note, '')
  where id = p_card_id;
end;
$$;
revoke execute on function public.request_card_refund(uuid, bigint, text, text) from public, anon;
grant execute on function public.request_card_refund(uuid, bigint, text, text) to authenticated;

-- 3. Hoàn thẻ (duyệt / admin tự hoàn): như 20261127140000, chỉ đổi quyền → admin ---------------------------
create or replace function public.refund_treatment_card(
  p_card_id uuid, p_amount bigint, p_method text, p_note text default ''
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_card record;
  v_paid bigint;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select id, deposit_used, cancelled_at, refunded_at into v_card
  from public.treatment_cards where id = p_card_id for update;
  if not found or v_card.cancelled_at is not null or v_card.refunded_at is not null then
    raise exception 'card_cancelled' using errcode = 'P0001';
  end if;
  select coalesce(sum(amount), 0) into v_paid from public.treatment_card_payments where card_id = p_card_id;
  if p_amount is null or p_amount < 0 or p_amount > v_card.deposit_used + v_paid then
    raise exception 'refund_over_paid' using errcode = 'P0001';
  end if;

  -- Tour Chờ nhận: xoá mềm TRƯỚC khi khoá thẻ (sau đó guard chặn mọi lần nhận).
  update public.tours
  set deleted_at = now()
  where not planned and technician_id is null and deleted_at is null
    and card_item_id in (select id from public.treatment_card_items where card_id = p_card_id);

  update public.treatment_cards
  set refunded_at = now(), refunded_by = auth.uid(), refund_amount = p_amount,
      refund_method = case when p_amount > 0 then p_method end, refund_note = coalesce(p_note, '')
  where id = p_card_id;

  delete from public.tours
  where planned and card_item_id in (select id from public.treatment_card_items where card_id = p_card_id);
end;
$$;
revoke execute on function public.refund_treatment_card(uuid, bigint, text, text) from public, anon;
grant execute on function public.refund_treatment_card(uuid, bigint, text, text) to authenticated;

-- 4. Thông báo thẻ (thay bản 20261128100000) ----------------------------------------------------------------
-- Bán thẻ → Telesales của khách. Yêu cầu hoàn → admin. Từ chối → người yêu cầu.
-- Hoàn → admin + Sales bán thẻ + người yêu cầu. Huỷ → Sales bán thẻ.
create or replace function public.notify_card_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_ref text := 'card:' || new.id;
  v_admins uuid[] := array(select p.id from public.profiles p where p.role = 'admin');
  v_data jsonb;
begin
  select jsonb_build_object('customer', c.full_name, 'code', new.code, 'amount', new.refund_amount)
    into v_data
  from public.customers c where c.id = new.customer_id;

  if tg_op = 'INSERT' then
    perform public.notify_users(
      array(select c.staff_id from public.customers c
            join public.profiles s on s.id = c.staff_id and s.department::text in ('telesales', 'telesales_leader')
            where c.id = new.customer_id),
      'card_created', v_data, '/customers', v_ref, v_actor, '{}');
  elsif new.refunded_at is not null and old.refunded_at is null then
    perform public.notify_users(v_admins || new.created_by || new.refund_requested_by,
      'card_refunded', v_data, '/cards', v_ref, v_actor, '{}');
  elsif new.cancelled_at is not null and old.cancelled_at is null then
    perform public.notify_users(array[new.created_by], 'card_cancelled', v_data, '/cards', v_ref, v_actor, '{}');
  elsif new.refund_requested_at is not null and old.refund_requested_at is null then
    perform public.notify_users(v_admins, 'card_refund_requested',
      v_data || jsonb_build_object('amount', new.refund_request_amount,
        'by', (select p.user_name from public.profiles p where p.id = new.refund_requested_by)),
      '/cards', v_ref, v_actor, '{}');
  elsif new.refund_requested_at is null and old.refund_requested_at is not null then
    perform public.notify_users(array[old.refund_requested_by], 'card_refund_rejected',
      v_data || jsonb_build_object('amount', old.refund_request_amount), '/cards', v_ref, v_actor, '{}');
  end if;
  return new;
end;
$$;
revoke execute on function public.notify_card_change() from public, anon, authenticated;

drop trigger if exists treatment_cards_notify on public.treatment_cards;
create trigger treatment_cards_notify
  after insert or update of refunded_at, cancelled_at, refund_requested_at on public.treatment_cards
  for each row execute function public.notify_card_change();

-- Kiểm tra:
--   select column_name from information_schema.columns where table_name = 'treatment_cards' and column_name like 'refund_request%';
--   select proname from pg_proc where proname in ('request_card_refund', 'refund_treatment_card');
