-- ============================================================================
-- Migration: Trợ lý CRM tra số liệu cho quản trị viên — LAVIAN-CRM (openspec assistant-admin-data)
-- Copy toàn bộ file vào Supabase SQL Editor, chạy 1 lần, TRƯỚC khi đưa bản app mới lên. Chạy lại an toàn.
-- Phụ thuộc (đã chạy): is_admin() (20261130100000), net_price() (20261222200000), no_purchase_status (20261225170000).
--
-- AI viết câu SELECT, DB chạy câu đó qua assistant_query(). Lớp chặn nằm ở DB, không trông vào AI:
--   - Schema `assistant` chỉ có view đã áp sẵn luật số liệu (bỏ dòng đã xoá, thẻ huỷ, dữ liệu sheet cũ; ngày theo UTC+7).
--     Không có tên, SĐT, địa chỉ, ghi chú, tin nhắn của khách. Không mở ra Data API.
--   - Role `assistant_reader` chỉ SELECT được các view đó; hàm chạy bằng quyền của role này.
--   - Hàm chỉ nhận quản trị viên đang hoạt động, giao dịch chỉ đọc, tối đa 101 dòng, hết giờ theo statement_timeout của API (8 giây).
-- Không đổi bảng, không đổi dữ liệu.
-- ============================================================================

-- 1. Role chỉ đọc ------------------------------------------------------------------------------------------
do $$ begin
  create role assistant_reader nologin noinherit;
exception when duplicate_object then null;
end $$;
grant assistant_reader to postgres; -- để đổi chủ hàm ở mục 3

create schema if not exists assistant;
revoke all on schema assistant from public, anon, authenticated;
grant usage on schema assistant to assistant_reader;

-- 2. View --------------------------------------------------------------------------------------------------
-- Tên nhân viên: trùng tên thì thêm bộ phận và 4 ký tự id, để gom theo tên không gộp nhầm 2 người.
create or replace view assistant.people as
select id, case when count(*) over (partition by user_name) > 1
  then user_name || ' (' || coalesce(department::text, role::text) || ' ' || left(id::text, 4) || ')' else user_name end as name
from public.profiles;

-- Thẻ chưa huỷ. Tiền khớp cardMoney (lib/cards.ts), người bán khớp cardSeller (lib/sales-report.ts).
create or replace view assistant.cards as
select c.id as card_id, c.code as card_code, c.customer_id,
  (c.created_at at time zone 'Asia/Ho_Chi_Minh')::date as sold_on,
  coalesce(sp.name, cp.name) as seller, coalesce(k.source, 'other') as source,
  i.is_combo, i.services,
  case when c.refund_amount is not null then m.paid - c.refund_amount else i.total - c.voucher_amount end as value_idr,
  m.paid - coalesce(c.refund_amount, 0) as collected_idr,
  case when c.refund_amount is not null then 0 else i.total - c.voucher_amount - m.paid end as due_idr,
  c.voucher_amount as voucher_idr,
  coalesce(c.refund_amount, 0) as refund_idr,
  (c.refunded_at at time zone 'Asia/Ho_Chi_Minh')::date as refunded_on
from public.treatment_cards c
join public.customers k on k.id = c.customer_id
left join public.clinic_appointments a on a.id = c.appointment_id
left join assistant.people sp on sp.id = a.sales_id
left join assistant.people cp on cp.id = c.created_by
cross join lateral (
  select coalesce(sum(x.price - coalesce(x.refund_amount, 0)), 0)::bigint as total,
    coalesce(bool_or(s.group_id = 'alis') and bool_or(s.group_id = 'bibir'), false) as is_combo,
    string_agg(s.name, ', ' order by x.price desc) as services
  from public.treatment_card_items x join public.services s on s.id = x.service_id
  where x.card_id = c.id
) i
cross join lateral (
  select (c.deposit_used + coalesce(sum(p.amount), 0))::bigint as paid
  from public.treatment_card_payments p where p.card_id = c.id
) m
where c.cancelled_at is null and c.sheet_ref is null;

create or replace view assistant.cancelled_cards as
select c.code as card_code, c.customer_id,
  (c.created_at at time zone 'Asia/Ho_Chi_Minh')::date as sold_on,
  (c.cancelled_at at time zone 'Asia/Ho_Chi_Minh')::date as cancelled_on,
  p.name as cancelled_by
from public.treatment_cards c left join assistant.people p on p.id = c.cancelled_by
where c.cancelled_at is not null and c.sheet_ref is null;

create or replace view assistant.card_items as
select c.card_id, c.card_code, c.customer_id, c.sold_on, c.seller,
  s.name as service, g.name as service_group, s.tourable as is_treatment,
  i.price::bigint as price_idr, i.sessions, i.is_upsale,
  (i.created_at at time zone 'Asia/Ho_Chi_Minh')::date as added_on,
  p.name as added_by,
  (i.refunded_at is not null or c.refunded_on is not null) as is_refunded
from public.treatment_card_items i
join assistant.cards c on c.card_id = i.card_id
join public.services s on s.id = i.service_id
join public.service_groups g on g.id = s.group_id
left join assistant.people p on p.id = i.created_by;

-- Doanh thu = tổng amount_idr, khớp trang Báo cáo: cọc trừ vào thẻ (ngày bán) + khoản thu (ngày thu) − hoàn (ngày hoàn).
create or replace view assistant.money as
select sold_on as day, 'deposit' as entry, null::text as method, deposit_used::bigint as amount_idr, card_code, customer_id, seller
from (select c.*, t.deposit_used from assistant.cards c join public.treatment_cards t on t.id = c.card_id) d
where deposit_used > 0
union all
select (p.paid_at at time zone 'Asia/Ho_Chi_Minh')::date, 'payment', p.method, p.amount::bigint, c.card_code, c.customer_id, c.seller
from public.treatment_card_payments p join assistant.cards c on c.card_id = p.card_id
union all
select refunded_on, 'refund', null, -refund_idr, card_code, customer_id, seller
from assistant.cards where refund_idr > 0 and refunded_on is not null;

create or replace view assistant.appointments as
select a.id as appointment_id, a.customer_id,
  (a.created_at at time zone 'Asia/Ho_Chi_Minh')::date as booked_on,
  (a.scheduled_at at time zone 'Asia/Ho_Chi_Minh')::date as visit_on,
  to_char(a.scheduled_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI') as visit_time,
  a.visit_status,
  a.visit_status in ('arrived', 'in_progress', 'done', 'no_purchase') as is_arrived,
  a.no_purchase_reason,
  t.name as telesales, s.name as sales, coalesce(k.source, 'other') as source,
  (select string_agg(g.name, ', ' order by g.sort_order) from public.service_groups g where g.id = any (a.service_categories)) as service_groups
from public.clinic_appointments a
join public.customers k on k.id = a.customer_id
left join assistant.people t on t.id = a.staff_id
left join assistant.people s on s.id = a.sales_id
where a.deleted_at is null and a.sheet_ref is null;

create or replace view assistant.customers as
select k.id as customer_id,
  (k.created_at at time zone 'Asia/Ho_Chi_Minh')::date as created_on,
  coalesce(k.source, 'other') as source, k.stage, p.name as telesales,
  coalesce(k.deposit_amount, 0)::bigint as deposit_idr,
  (k.follow_up_at at time zone 'Asia/Ho_Chi_Minh')::date as follow_up_on,
  k.referrer_id is not null as is_referred
from public.customers k left join assistant.people p on p.id = k.staff_id
where k.deleted_at is null and k.sheet_ref is null;

-- Tour thật (không gồm tour dự kiến). Hoá đơn chỉ ở tour đầu của dòng dịch vụ, công theo lib/tours.ts.
create or replace view assistant.tours as
select t.id as tour_id, t.customer_id, t.tour_date as tour_on, m.name as master, t.service_detail as tour_kind, s.name as service,
  t.technician_id is not null and t.tour_date <= (now() at time zone 'Asia/Ho_Chi_Minh')::date as is_done,
  t.confirmed_at is not null as is_confirmed,
  coalesce(case when t.card_item_id is null
    or row_number() over (partition by t.card_item_id order by t.tour_date, t.created_at) = 1 then n.net end, 0) as bill_idr,
  round(coalesce(n.net, 0) * case t.service_detail when 'new' then 0.07 when 'debt' then 0.07 when 'retouch' then 0.03 else 0 end)::bigint as commission_idr
from public.tours t
left join assistant.people m on m.id = t.technician_id
left join public.services s on s.id = t.service_id
left join lateral (select public.net_price(i) as net from public.treatment_card_items i where i.id = t.card_item_id) n on true
where t.deleted_at is null and not t.planned;

create or replace view assistant.staff as
select n.name, p.department::text as department, p.role::text as role, p.status::text = 'active' as is_active
from public.profiles p join assistant.people n on n.id = p.id;

create or replace view assistant.leave_requests as
select n.name as staff, p.department::text as department, l.kind as leave_kind, l.start_date as start_on, l.end_date as end_on,
  l.period, l.status as leave_status
from public.leave_requests l join public.profiles p on p.id = l.user_id join assistant.people n on n.id = p.id;

revoke all on all tables in schema assistant from public, anon, authenticated, service_role;
grant select on all tables in schema assistant to assistant_reader;
-- Hàm trong view chạy bằng quyền người đọc view, không phải chủ view. net_price tự kiểm quyền của người đang đăng nhập.
grant execute on function public.net_price(public.treatment_card_items) to assistant_reader;
grant execute on function public.is_admin() to assistant_reader;

-- 3. Hàm chạy câu SELECT của trợ lý ---------------------------------------------------------------------------
create or replace function public.assistant_query(p_sql text)
returns json
language plpgsql
stable
security definer
set search_path = assistant, pg_temp
set timezone = 'Asia/Ho_Chi_Minh'
as $$
declare
  v_rows json;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  perform set_config('transaction_read_only', 'on', true);
  -- Xuống dòng trước dấu ngoặc: câu kết thúc bằng chú thích "--" không nuốt mất phần sau.
  execute format(E'select coalesce(json_agg(t), \'[]\'::json) from (select * from (%s\n) q limit 101) t', p_sql) into v_rows;
  return v_rows;
end;
$$;

-- Đổi chủ hàm: role mới cần quyền CREATE ở schema public đúng lúc đổi.
grant create on schema public to assistant_reader;
alter function public.assistant_query(text) owner to assistant_reader;
revoke create on schema public from assistant_reader;
revoke all on function public.assistant_query(text) from public, anon, service_role;
grant execute on function public.assistant_query(text) to authenticated; -- hàm tự chặn người không phải quản trị viên

notify pgrst, 'reload schema';

-- Kiểm tra sau khi chạy: chủ hàm phải là assistant_reader, không cột nào chứa tên / SĐT khách.
select proname, pg_get_userbyid(proowner) as chu_ham from pg_proc where proname = 'assistant_query';
