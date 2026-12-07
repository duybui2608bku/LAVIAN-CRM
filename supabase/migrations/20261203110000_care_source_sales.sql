-- ============================================================================
-- CSKH thẻ (openspec care-drawer-staff, 2026-12-03): RPC journey_due_source trả thêm customers[].sales_id
-- để cột "Nhân viên" hiện Telesales · Sales · Master. Sales = customers.sales_id, trống thì Sales lịch hẹn gần nhất.
-- Chạy sau 20261203100000_tour_time.sql. Chạy lại an toàn. Chỉ thêm 1 trường, phần còn lại giữ nguyên.
-- ============================================================================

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
            'id', i.id, 'service_id', i.service_id, 'sessions', i.sessions, 'refunded_at', i.refunded_at, 'is_upsale', i.is_upsale,
            'service', jsonb_build_object('group_id', s.group_id, 'tourable', s.tourable))), '[]'::jsonb)
          from public.treatment_card_items i join public.services s on s.id = i.service_id
          where i.card_id = c.id)))
      from cards c), '[]'::jsonb),
    -- Gồm cả tour dự kiến (planned) để hiện "Tour tiếp theo"; journeyDue tự bỏ tour dự kiến.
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
        -- Sales: hồ sơ khách; trống thì Sales của lịch hẹn gần nhất có Sales (Sales thường chỉ ghi ở lịch hẹn).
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
