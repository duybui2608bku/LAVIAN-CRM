-- Tạm tắt dữ liệu Google Sheet cũ: SĐT của khách chỉ có trên sheet không còn chặn nhập khách mới
-- (openspec/changes/hide-sheet-data). Không phụ thuộc file khác. Chạy lại an toàn. Không xoá dữ liệu.
-- Chạy trước hay sau khi deploy đều được; SĐT chỉ mở khoá khi đã có cả hai.
--
-- 1. Khách sheet đã có lịch hẹn hoặc thẻ bán trên CRM (18 khách ngày 16/12/2026) → thành khách CRM, để không bị ẩn cùng sheet.
--    Lịch và thẻ nhập từ sheet của họ giữ sheet_ref nên vẫn ẩn.
-- 2. Hai index "1 SĐT = 1 khách" chỉ còn tính khách CRM.
-- 3. Index "1 khách không có 2 lịch cùng giờ" chỉ còn tính lịch CRM: nhập lại lịch trùng giờ với lịch sheet đang ẩn được.
-- 4. journey_due_source (trang CSKH): "đã hẹn" chỉ tính lịch CRM. Phần còn lại của hàm giữ nguyên bản 20261207100000.

begin;

update public.customers c set sheet_ref = null
where c.sheet_ref is not null and c.deleted_at is null
  and (exists (select 1 from public.clinic_appointments a
               where a.customer_id = c.id and a.sheet_ref is null and a.deleted_at is null)
    or exists (select 1 from public.treatment_cards t where t.customer_id = c.id and t.sheet_ref is null));

drop index if exists public.customers_phone_active_uidx;
create unique index customers_phone_active_uidx
  on public.customers (phone)
  where deleted_at is null and phone <> '' and sheet_ref is null;

drop index if exists public.customers_phone_digits_uidx;
create unique index customers_phone_digits_uidx
  on public.customers (regexp_replace(regexp_replace(phone, '\D', '', 'g'), '^(62|0)', ''))
  where deleted_at is null and phone ~ '\d' and sheet_ref is null;

drop index if exists public.clinic_appointments_customer_time_idx;
create unique index clinic_appointments_customer_time_idx
  on public.clinic_appointments (customer_id, scheduled_at)
  where deleted_at is null and sheet_ref is null;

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
            and a.sheet_ref is null -- lịch sheet đang ẩn không tính là đã hẹn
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

commit;

-- Khách sheet trùng SĐT với khách CRM (nhập lại sau ngày tắt) — phải gộp hết trước khi bật lại sheet:
-- select s.id as sheet_id, k.id as crm_id
-- from public.customers s join public.customers k
--   on regexp_replace(regexp_replace(k.phone, '\D', '', 'g'), '^(62|0)', '') = regexp_replace(regexp_replace(s.phone, '\D', '', 'g'), '^(62|0)', '')
-- where s.sheet_ref is not null and k.sheet_ref is null and s.deleted_at is null and k.deleted_at is null and s.phone ~ '\d';
--
-- Bỏ (chỉ chạy được khi câu trên trả 0 dòng): tạo lại 3 index và hàm, không có "sheet_ref is null"
-- (bản cũ ở 20261119100000_customer_phone_unique.sql, 20261214100000_phone_digits_validate.sql, 20261031065602_clinic_appointments.sql, 20261207100000_sheet_legacy_import.sql).
