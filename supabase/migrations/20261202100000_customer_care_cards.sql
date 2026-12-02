-- Mục đích (openspec customer-care-cards, 02/12/2026): menu "Chăm sóc khách hàng → Thẻ liệu trình".
--   1. Bảng care_checkins — lượt hỏi thăm khách (ai, lúc nào, đã cover tới tour ngày nào, ghi chú CSKH đi kèm).
--      Khách "cần hỏi thăm" = có tour đã làm sau mốc covered_until mới nhất (tính ở app, lib/care.ts).
--   2. Quyền care.view / care.edit — nối thêm cho telesales, telesales_leader (giữ quyền khác).
--   3. journey_due_source: thêm tour dự kiến + id / Master của tour, mốc đã hỏi thăm của khách, lượt hỏi thăm 7 ngày;
--      cho phép người có care.view gọi.
--   4. notify_journey_digest: thêm p_care (số khách cần hỏi thăm), kiểm care.view thay bộ phận, link /care/cards.
--      Tham số mới có default → app cũ gọi 3 tham số vẫn chạy.
-- Thứ tự: SAU 20261128100000_realtime_notifications.sql và 20261123160000_card_code_refund_delete.sql. Chạy lại an toàn.

-- ─────────────────────────── 1. Lượt hỏi thăm ───────────────────────────
create table if not exists public.care_checkins (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  kind text not null default 'card' check (kind in ('card')), -- CSKH nhóm khác thêm giá trị sau
  covered_until date not null,                                  -- ngày tour đã làm gần nhất lúc bấm
  note_id text,                                                 -- id ghi chú CSKH trong customers.notes (hoàn tác gỡ cùng)
  created_by uuid not null default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);
create index if not exists care_checkins_customer_idx on public.care_checkins (customer_id, kind, covered_until desc);
create index if not exists care_checkins_created_idx on public.care_checkins (created_at desc);
create index if not exists care_checkins_created_by_idx on public.care_checkins (created_by);

alter table public.care_checkins enable row level security;

drop policy if exists care_checkins_read on public.care_checkins;
create policy care_checkins_read on public.care_checkins for select to authenticated
  using ((select public.has_permission('care.view')));

drop policy if exists care_checkins_insert on public.care_checkins;
create policy care_checkins_insert on public.care_checkins for insert to authenticated
  with check ((select public.has_permission('care.edit')) and created_by = (select auth.uid()));

-- Hoàn tác: chỉ người ghi hoặc admin. Không có update.
drop policy if exists care_checkins_delete on public.care_checkins;
create policy care_checkins_delete on public.care_checkins for delete to authenticated
  using ((select public.has_permission('care.edit'))
    and (created_by = (select auth.uid()) or (select public.is_admin())));

revoke all on public.care_checkins from anon, authenticated;
grant select, insert, delete on public.care_checkins to authenticated;

-- ─────────────────────────── 2. Quyền ───────────────────────────
update public.department_permissions
  set permissions = array(select distinct unnest(permissions || array['care.view', 'care.edit']) order by 1)
  where department in ('telesales', 'telesales_leader')
    and not permissions @> array['care.view', 'care.edit'];

-- ─────────────────────────── 3. Nguồn dữ liệu trang CSKH ───────────────────────────
-- Security definer vì Telesales không đọc được thẻ / tour (RLS). Không trả tiền.
create or replace function public.journey_due_source(p_since timestamptz)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with cards as (
    select c.id, c.customer_id from public.treatment_cards c where c.cancelled_at is null and c.refunded_at is null
  ),
  recent as (
    select ci.* from public.care_checkins ci where ci.created_at >= now() - interval '7 days'
  )
  select jsonb_build_object(
    'cards', coalesce((select jsonb_agg(jsonb_build_object(
        'id', c.id, 'customer_id', c.customer_id, 'cancelled_at', null,
        'items', (select coalesce(jsonb_agg(jsonb_build_object(
            'id', i.id, 'service_id', i.service_id, 'sessions', i.sessions, 'refunded_at', i.refunded_at,
            'service', jsonb_build_object('group_id', s.group_id, 'tourable', s.tourable))), '[]'::jsonb)
          from public.treatment_card_items i join public.services s on s.id = i.service_id
          where i.card_id = c.id)))
      from cards c), '[]'::jsonb),
    -- Gồm cả tour dự kiến (planned) để hiện "Tour tiếp theo"; journeyDue tự bỏ tour dự kiến.
    'tours', coalesce((select jsonb_agg(jsonb_build_object(
        'id', t.id, 'card_item_id', t.card_item_id, 'tour_date', t.tour_date,
        'service_detail', t.service_detail, 'service_session', t.service_session,
        'technician_id', t.technician_id, 'planned', t.planned))
      from public.tours t
      join public.treatment_card_items i on i.id = t.card_item_id
      join cards c on c.id = i.card_id
      where t.deleted_at is null), '[]'::jsonb),
    'customers', coalesce((select jsonb_agg(jsonb_build_object(
        'id', k.id, 'full_name', k.full_name, 'phone', k.phone, 'staff_id', k.staff_id,
        'thread_link', k.thread ->> 'link',
        'cared_until', (select max(ci.covered_until) from public.care_checkins ci
          where ci.customer_id = k.id and ci.kind = 'card'),
        'next_at', (select min(a.scheduled_at) from public.clinic_appointments a
          where a.customer_id = k.id and a.deleted_at is null and a.scheduled_at >= p_since
            and a.visit_status is distinct from 'cancelled' and a.visit_status is distinct from 'rescheduled')))
      from public.customers k
      where k.id in (select customer_id from cards)), '[]'::jsonb),
    -- Lượt hỏi thăm 7 ngày (bộ lọc "Đã hỏi thăm" + hoàn tác). Kèm tên khách vì thẻ có thể đã huỷ sau đó.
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
$$;
revoke execute on function public.journey_due_source(timestamptz) from public, anon;
grant execute on function public.journey_due_source(timestamptz) to authenticated;

-- ─────────────────────────── 4. Thông báo sáng CSKH ───────────────────────────
drop function if exists public.notify_journey_digest(date, int, int);
create or replace function public.notify_journey_digest(p_date date, p_today int, p_overdue int, p_care int default 0)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, kind, data, link, ref)
  select p.id, 'journey_digest',
         jsonb_build_object('today', greatest(p_today, 0), 'overdue', greatest(p_overdue, 0),
           'care', greatest(coalesce(p_care, 0), 0), 'date', p_date),
         '/care/cards', p_date::text
  from public.profiles p
  where p.id = (select auth.uid())
    and p.status = 'active'
    and public.has_permission('care.view')
    and greatest(p_today, 0) + greatest(p_overdue, 0) + greatest(coalesce(p_care, 0), 0) > 0
    and p_date between (now() at time zone 'Asia/Ho_Chi_Minh')::date - 1 and (now() at time zone 'Asia/Ho_Chi_Minh')::date + 1
  on conflict (user_id, kind, ref) where kind = 'journey_digest' do nothing;
$$;
revoke execute on function public.notify_journey_digest(date, int, int, int) from public, anon;
grant execute on function public.notify_journey_digest(date, int, int, int) to authenticated;

-- Thông báo cũ trỏ trang đã chuyển (app cũng redirect, đổi link cho gọn).
update public.notifications set link = '/care/cards' where kind = 'journey_digest' and link = '/customers/journey';

-- Kiểm tra:
--   select department, permissions from public.department_permissions order by 1;
--   select policyname, cmd from pg_policies where tablename = 'care_checkins';
--   select pg_get_function_identity_arguments(oid) from pg_proc where proname = 'notify_journey_digest'; -- 1 dòng, 4 tham số
--   select jsonb_object_keys(public.journey_due_source(now()));  -- cards, tours, customers, checkins (khi đăng nhập)
