-- ============================================================================
-- Sổ tiền cọc: lưu ngày nhận từng khoản cọc để tính Thực thu (openspec money-metrics-redefine)
-- Copy toàn bộ vào Supabase SQL Editor, chạy 1 lần, TRƯỚC khi đưa bản app mới lên. Chạy lại an toàn.
-- Phụ thuộc (đã chạy): card_audit + customers_audit (20261212160000), has_permission (20261227150000),
--                      schema assistant (20261225210000).
-- Không đổi customers.deposit_amount, thẻ, khoản thu, hoa hồng.
-- ============================================================================
begin;

-- 1. Bảng: mỗi lần tiền cọc của khách đổi là 1 dòng; tổng các dòng = customers.deposit_amount ----------------
create table if not exists public.customer_deposits (
  id bigint generated always as identity primary key,
  customer_id uuid not null references public.customers (id) on delete cascade,
  amount numeric(14,2) not null check (amount <> 0), -- âm = sửa giảm / trả lại cọc
  received_at timestamptz not null default now(),
  estimated boolean not null default false, -- cọc cũ, ngày ước tính
  created_by uuid references public.profiles (id) on delete set null
);
create index if not exists customer_deposits_received_idx on public.customer_deposits (received_at);
create index if not exists customer_deposits_customer_idx on public.customer_deposits (customer_id);

-- Chỉ đọc; ghi duy nhất qua trigger bên dưới.
alter table public.customer_deposits enable row level security;
revoke all on public.customer_deposits from anon, authenticated;
grant select on public.customer_deposits to authenticated;
drop policy if exists customer_deposits_select on public.customer_deposits;
create policy customer_deposits_select on public.customer_deposits for select to authenticated
  using ((select public.has_permission('appointments.view', 'cards.view', 'reports.view')));

-- 2. Trigger: form khách, lead-form, mọi chỗ sửa cọc đều tự vào sổ ------------------------------------------
-- Chặn sửa khách trong lúc nạp dữ liệu cũ, để không khoản nào bị sót hay ghi 2 lần.
lock table public.customers in share row exclusive mode;

create or replace function public.customer_deposit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_delta numeric := coalesce(new.deposit_amount, 0) - case when tg_op = 'UPDATE' then coalesce(old.deposit_amount, 0) else 0 end;
begin
  if v_delta <> 0 then
    insert into public.customer_deposits (customer_id, amount, created_by)
    values (new.id, v_delta, (select p.id from public.profiles p where p.id = auth.uid()));
  end if;
  return null;
end;
$$;
revoke execute on function public.customer_deposit_log() from public, anon, authenticated;

drop trigger if exists customers_deposit_log on public.customers;
create trigger customers_deposit_log after insert or update of deposit_amount on public.customers
  for each row execute function public.customer_deposit_log();

-- 3. Cọc cũ (chỉ khách chưa có dòng nào trong sổ) -----------------------------------------------------------
with start as (
  select min(at) as at from public.card_audit where table_name = 'customers'
),
todo as (
  select k.id, k.created_at, coalesce(k.deposit_amount, 0) as amount from public.customers k
  where not exists (select 1 from public.customer_deposits d where d.customer_id = k.id)
),
-- Lần đổi cọc có trong nhật ký: đúng ngày.
logged as (
  select a.row_id as customer_id, a.at, a.id, a.actor,
    coalesce((a.old_row ->> 'deposit_amount')::numeric, 0) as before,
    coalesce((a.new_row ->> 'deposit_amount')::numeric, 0) as after
  from public.card_audit a join todo on todo.id = a.row_id
  where a.table_name = 'customers' and a.new_row ? 'deposit_amount'
),
-- Số cọc có sẵn trước lần đổi đầu tiên.
opening as (
  select t.id as customer_id, t.created_at,
    coalesce((select l.before from logged l where l.customer_id = t.id order by l.at, l.id limit 1), t.amount) as amount,
    (select min(l.at) from logged l where l.customer_id = t.id) as first_log,
    least(
      (select min(a.created_at) from public.clinic_appointments a where a.customer_id = t.id and a.deleted_at is null),
      (select min(c.created_at) from public.treatment_cards c where c.customer_id = t.id and c.cancelled_at is null and c.deposit_used > 0)
    ) as guess
  from todo t
)
insert into public.customer_deposits (customer_id, amount, received_at, estimated, created_by)
select l.customer_id, l.after - l.before, l.at, false, p.id
from logged l left join public.profiles p on p.id = l.actor
where l.after <> l.before
union all
-- Khách tạo sau khi có nhật ký: cọc nhập ngay lúc tạo → đúng ngày tạo.
-- Còn lại ước tính: lịch hẹn đầu tiên hoặc thẻ đầu tiên trừ cọc, lấy ngày sớm hơn; không có thì ngày tạo khách.
select o.customer_id, o.amount,
  case when o.created_at >= s.at then o.created_at
    else least(greatest(coalesce(o.guess, o.created_at), o.created_at), o.first_log, s.at) end,
  coalesce(o.created_at < s.at, true), null
from opening o cross join start s
where o.amount <> 0;

-- 4. Trợ lý CRM: Thực thu đọc view assistant.cash; assistant.money giữ nguyên làm nền hoa hồng ---------------
create or replace view assistant.cash as
select (d.received_at at time zone 'Asia/Ho_Chi_Minh')::date as day, 'deposit' as entry, null::text as method,
  d.amount::bigint as amount_idr, null::text as card_code, d.customer_id,
  (select c.seller from assistant.cards c join public.treatment_cards t on t.id = c.card_id
   where c.customer_id = d.customer_id and t.deposit_used > 0 order by t.created_at, t.id limit 1) as seller,
  d.estimated as is_estimated_day
from public.customer_deposits d join public.customers k on k.id = d.customer_id
where k.deleted_at is null and k.sheet_ref is null
union all
select day, entry, method, amount_idr, card_code, customer_id, seller, false
from assistant.money where entry <> 'deposit';
revoke all on assistant.cash from public, anon, authenticated, service_role;
grant select on assistant.cash to assistant_reader;

commit;

notify pgrst, 'reload schema';

-- Kiểm tra sau khi chạy: lech = 0. uoc_tinh = số khoản cọc cũ có ngày ước tính.
select
  (select count(*) from public.customers k
   where coalesce(k.deposit_amount, 0) <> (select coalesce(sum(d.amount), 0) from public.customer_deposits d where d.customer_id = k.id)) as lech,
  (select count(*) from public.customer_deposits) as so_khoan,
  (select count(*) from public.customer_deposits where estimated) as uoc_tinh;
