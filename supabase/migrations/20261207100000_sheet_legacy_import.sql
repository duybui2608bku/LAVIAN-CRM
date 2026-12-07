-- Import dữ liệu cũ từ Google Sheet (openspec/changes/sheet-legacy-import).
-- Chạy TRƯỚC các lô scripts/sheet-import/out/sql/NNN_*.sql. Chạy lại an toàn.
--
-- 1. sheet_ref: null = dữ liệu CRM; có giá trị = dòng import từ sheet ("cust:<sđt>", "<tab>!<dòng>#<khối>").
--    Vừa là cờ nguồn, vừa là khoá chạy lại (on conflict do nothing), vừa để hoàn tác (undo.sql).
-- 2. customers.sheet_sessions: lịch sử buổi làm trên sheet (Sulam baru, Laser 1…, Retouch) — chỉ xem.
-- 3. Thẻ sheet CHỈ XEM: chặn thêm / sửa DV, thanh toán, hoàn tiền, tạo tour. Lô import chạy với
--    session_replication_role = replica nên trigger này không chặn lúc import.
-- 4. CSKH (journey_due_source) + doanh thu giới thiệu (referral_collected) bỏ qua thẻ sheet.

alter table public.customers add column if not exists sheet_ref text;
alter table public.customers add column if not exists sheet_sessions jsonb not null default '[]'::jsonb;
alter table public.clinic_appointments add column if not exists sheet_ref text;
alter table public.treatment_cards add column if not exists sheet_ref text;

create unique index if not exists customers_sheet_ref_key on public.customers (sheet_ref) where sheet_ref is not null;
create unique index if not exists clinic_appointments_sheet_ref_key on public.clinic_appointments (sheet_ref) where sheet_ref is not null;
create unique index if not exists treatment_cards_sheet_ref_key on public.treatment_cards (sheet_ref) where sheet_ref is not null;

comment on column public.treatment_cards.sheet_ref is 'Thẻ import từ Google Sheet cũ (chỉ xem). null = thẻ bán trên CRM.';
comment on column public.customers.sheet_sessions is 'Lịch sử buổi làm trên sheet cũ [{date, tab, row, service, steps[], note}] — chỉ xem.';

-- ── Thẻ sheet chỉ xem ──
create or replace function public.sheet_card_readonly()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_card uuid;
begin
  if tg_table_name = 'treatment_cards' then
    if old.sheet_ref is not null and (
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

  if tg_table_name = 'tours' then
    if new.card_item_id is null then return new; end if;
    select i.card_id into v_card from public.treatment_card_items i where i.id = new.card_item_id;
  else
    v_card := new.card_id;  -- treatment_card_items / treatment_card_payments
  end if;
  if exists (select 1 from public.treatment_cards c where c.id = v_card and c.sheet_ref is not null) then
    raise exception 'sheet_card_readonly' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists treatment_cards_sheet_readonly on public.treatment_cards;
create trigger treatment_cards_sheet_readonly before update on public.treatment_cards
  for each row execute function public.sheet_card_readonly();
drop trigger if exists treatment_card_items_sheet_readonly on public.treatment_card_items;
create trigger treatment_card_items_sheet_readonly before insert or update on public.treatment_card_items
  for each row execute function public.sheet_card_readonly();
drop trigger if exists treatment_card_payments_sheet_readonly on public.treatment_card_payments;
create trigger treatment_card_payments_sheet_readonly before insert or update on public.treatment_card_payments
  for each row execute function public.sheet_card_readonly();
drop trigger if exists tours_sheet_readonly on public.tours;
create trigger tours_sheet_readonly before insert or update of card_item_id on public.tours
  for each row execute function public.sheet_card_readonly();

-- ── CSKH: bỏ thẻ sheet (chỉ khác bản 20261205090000 ở dòng "c.sheet_ref is null") ──
create or replace function public.journey_due_source(p_since timestamp with time zone)
 returns jsonb
 language sql
 stable security definer
 set search_path to ''
as $function$
  with cards as (
    select c.id, c.customer_id from public.treatment_cards c
    where c.cancelled_at is null and c.refunded_at is null and c.sheet_ref is null
  ),
  recent as (
    select ci.* from public.care_checkins ci where ci.created_at >= now() - interval '7 days'
  )
  select jsonb_build_object(
    'cards', coalesce((select jsonb_agg(jsonb_build_object(
        'id', c.id, 'customer_id', c.customer_id, 'cancelled_at', null,
        'items', (select coalesce(jsonb_agg(jsonb_build_object(
            'id', i.id, 'service_id', i.service_id, 'sessions', i.sessions, 'refunded_at', i.refunded_at, 'is_upsale', i.is_upsale,
            'service', jsonb_build_object('group_id', s.group_id, 'tourable', s.tourable))), '[]'::jsonb)
          from public.treatment_card_items i join public.services s on s.id = i.service_id
          where i.card_id = c.id)))
      from cards c), '[]'::jsonb),
    'tours', coalesce((select jsonb_agg(jsonb_build_object(
        'id', t.id, 'card_item_id', t.card_item_id, 'tour_date', t.tour_date, 'tour_time', to_char(t.tour_time, 'HH24:MI'),
        'service_detail', t.service_detail, 'service_session', t.service_session,
        'technician_id', t.technician_id, 'planned', t.planned))
      from public.tours t
      join public.treatment_card_items i on i.id = t.card_item_id
      join cards c on c.id = i.card_id
      where t.deleted_at is null), '[]'::jsonb),
    'customers', coalesce((select jsonb_agg(jsonb_build_object(
        'id', k.id, 'full_name', k.full_name, 'phone', k.phone, 'staff_id', k.staff_id,
        'sales_id', coalesce(k.sales_id, (select a.sales_id from public.clinic_appointments a
          where a.customer_id = k.id and a.deleted_at is null and a.sales_id is not null
          order by a.scheduled_at desc limit 1)),
        'thread_link', k.thread ->> 'link',
        'cared_until', (select max(ci.covered_until) from public.care_checkins ci
          where ci.customer_id = k.id and ci.kind = 'card'),
        'next_at', (select min(a.scheduled_at) from public.clinic_appointments a
          where a.customer_id = k.id and a.deleted_at is null and a.scheduled_at >= p_since
            and a.visit_status is distinct from 'cancelled' and a.visit_status is distinct from 'rescheduled')))
      from public.customers k
      where k.id in (select customer_id from cards)), '[]'::jsonb),
    'checkins', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'customer_id', r.customer_id, 'covered_until', r.covered_until,
        'created_by', r.created_by, 'created_at', r.created_at,
        'customer', jsonb_build_object('id', k.id, 'full_name', k.full_name, 'phone', k.phone, 'staff_id', k.staff_id,
          'thread_link', k.thread ->> 'link'),
        'note', (select n ->> 'text' from jsonb_array_elements(coalesce(k.notes, '[]'::jsonb)) n
          where n ->> 'id' = r.note_id limit 1)) order by r.created_at desc)
      from recent r join public.customers k on k.id = r.customer_id
      where r.kind = 'card'), '[]'::jsonb)
  )
  where public.has_permission('customers.view', 'cards.view', 'care.view');
$function$;

-- ── Doanh thu giới thiệu: chỉ thẻ bán trên CRM ──
create or replace function public.referral_collected()
 returns table(customer_id uuid, referrer_id uuid, full_name text, phone text, stage text, cards integer, collected bigint)
 language sql
 stable security definer
 set search_path to ''
as $function$
  select k.id, k.referrer_id, k.full_name, k.phone, k.stage,
         count(c.id)::int,
         coalesce(sum(c.deposit_used
           + coalesce((select sum(p.amount) from public.treatment_card_payments p where p.card_id = c.id), 0)
           - coalesce(c.refund_amount, 0)), 0)::bigint
  from public.customers k
  left join public.treatment_cards c on c.customer_id = k.id and c.cancelled_at is null and c.sheet_ref is null
  where k.referrer_id is not null
    and k.deleted_at is null
    and public.has_permission('referrals.view')
  group by k.id;
$function$;
