-- Chuyển dữ liệu đợt 1 từ bảng tạm public._sheet_import_staging (push_stage.py) vào bảng thật. 1 transaction.
-- replica: tắt trigger thông báo / log / audit / guard trong transaction này (dữ liệu đã kiểm ở build.py), kiểm mồ côi cuối.
-- Chạy lại an toàn: on conflict do nothing; cập nhật khách cũ chỉ khi chưa có ghi chú by = 'Sheet'.
begin;
set local session_replication_role = replica;

insert into public.customers (id, full_name, phone, source, stage, staff_id, sales_id, first_contact, notes, service_categories, created_at, updated_at, sheet_ref, sheet_sessions)
select r.id, r.full_name, r.phone, r.source, r.stage, r.staff_id, r.sales_id, r.first_contact, r.notes, r.service_categories, r.created_at, r.updated_at, r.sheet_ref, r.sheet_sessions
from public._sheet_import_staging s cross join lateral jsonb_populate_record(null::public.customers, s.data) r
where s.kind = 'customers'
on conflict (sheet_ref) where sheet_ref is not null do nothing;

update public.customers c set sheet_sessions = s.data -> 'sheet_sessions', notes = c.notes || (s.data -> 'notes')
from public._sheet_import_staging s
where s.kind = 'customer_update' and c.id = (s.data ->> 'id')::uuid and not c.notes @> '[{"by": "Sheet"}]'::jsonb;

insert into public.clinic_appointments (id, customer_id, scheduled_at, checked_in, staff_id, sales_id, booking_confirm, service_categories, visit_status, notes, created_by, created_at, updated_at, sheet_ref)
select r.id, r.customer_id, r.scheduled_at, r.checked_in, r.staff_id, r.sales_id, r.booking_confirm, r.service_categories, r.visit_status, r.notes, null, r.created_at, r.updated_at, r.sheet_ref
from public._sheet_import_staging s cross join lateral jsonb_populate_record(null::public.clinic_appointments, s.data) r
where s.kind = 'appointments'
on conflict (sheet_ref) where sheet_ref is not null do nothing;

insert into public.treatment_cards (id, code, customer_id, voucher_amount, note, created_by, created_at, updated_at, sheet_ref)
select r.id, r.code, r.customer_id, r.voucher_amount, r.note, null, r.created_at, r.updated_at, r.sheet_ref
from public._sheet_import_staging s cross join lateral jsonb_populate_record(null::public.treatment_cards, s.data) r
where s.kind = 'cards'
on conflict (sheet_ref) where sheet_ref is not null do nothing;

insert into public.treatment_card_items (id, card_id, service_id, price, sessions, created_by, created_at)
select r.id, r.card_id, r.service_id, r.price, r.sessions, null, r.created_at
from public._sheet_import_staging s cross join lateral jsonb_populate_record(null::public.treatment_card_items, s.data) r
where s.kind = 'items'
on conflict (id) do nothing;

insert into public.treatment_card_payments (id, card_id, amount, method, paid_at, note, created_by, created_at)
select r.id, r.card_id, r.amount, r.method, r.paid_at, r.note, null, r.created_at
from public._sheet_import_staging s cross join lateral jsonb_populate_record(null::public.treatment_card_payments, s.data) r
where s.kind = 'payments'
on conflict (id) do nothing;

do $$ begin
  if exists (select 1 from public.clinic_appointments a where a.sheet_ref is not null and not exists (select 1 from public.customers c where c.id = a.customer_id))
  or exists (select 1 from public.treatment_cards t where t.sheet_ref is not null and not exists (select 1 from public.customers c where c.id = t.customer_id))
  or exists (select 1 from public.treatment_card_items i where not exists (select 1 from public.treatment_cards t where t.id = i.card_id))
  or exists (select 1 from public.treatment_card_payments p where not exists (select 1 from public.treatment_cards t where t.id = p.card_id))
  then raise exception 'sheet_import_orphan'; end if;
end $$;

set local session_replication_role = origin;
select (select count(*) from public.customers where sheet_ref is not null) khach_moi,
       (select count(*) from public.customers where sheet_ref is null and notes @> '[{"by": "Sheet"}]'::jsonb) khach_cu_cap_nhat,
       (select count(*) from public.clinic_appointments where sheet_ref is not null) lich_hen,
       (select count(*) from public.treatment_cards where sheet_ref is not null) the,
       (select count(*) from public.treatment_card_items i join public.treatment_cards t on t.id = i.card_id where t.sheet_ref is not null) dong_dv,
       (select count(*) from public.treatment_card_payments p join public.treatment_cards t on t.id = p.card_id where t.sheet_ref is not null) thanh_toan,
       (select sum(p.amount) from public.treatment_card_payments p join public.treatment_cards t on t.id = p.card_id where t.sheet_ref is not null) da_thu;
commit;
