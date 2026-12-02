-- Mục đích (openspec referral-commission, 02/12/2026): hoa hồng người giới thiệu khách.
--   1. Bảng referrers — người giới thiệu (tên + SĐT unique), tách khỏi customers để không làm bẩn danh sách khách / KPI.
--   2. Cột customers.referrer_id + trigger customers_referrer_guard: khách đã có thẻ (chưa huỷ) mà đã có người giới thiệu
--      → chỉ admin đổi / gỡ (thêm lần đầu không chặn).
--   3. Bảng referral_payouts — sổ chi hoa hồng (chỉ thêm, xoá chỉ admin).
--   4. RPC referral_collected() — tiền thực thu theo từng khách được giới thiệu (security definer: người xem hoa hồng
--      có thể không có quyền thẻ). Hoa hồng = 5% × tiền thực thu, tính ở app (lib/referrals.ts).
-- Quyền mới referrals.view / referrals.edit — KHÔNG cấp sẵn cho bộ phận nào (admin tick ở /users).
-- Thứ tự: SAU 20261122130000_rls_by_permission.sql, 20261123160000_card_code_refund_delete.sql. Chạy lại an toàn.

-- ─────────────────────────── 1. Người giới thiệu ───────────────────────────
create table if not exists public.referrers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(btrim(full_name)) between 1 and 200),
  phone text not null unique check (phone ~ '^[0-9][0-9 -]{5,29}$'), -- đã formatPhone (lib/phone.ts), như customers.phone
  note text not null default '' check (length(note) <= 1000),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists referrers_updated_at on public.referrers;
create trigger referrers_updated_at before update on public.referrers
  for each row execute function public.set_updated_at();

alter table public.referrers enable row level security;

-- Đọc: người sửa / xem khách (ô chọn ở drawer khách) + người xem hoa hồng.
drop policy if exists referrers_read on public.referrers;
create policy referrers_read on public.referrers for select to authenticated
  using ((select public.has_permission('customers.view', 'customers.edit', 'referrals.view')));

-- Thêm: ngay trong ô chọn ở drawer khách (customers.edit) hoặc ở trang Người giới thiệu.
drop policy if exists referrers_insert on public.referrers;
create policy referrers_insert on public.referrers for insert to authenticated
  with check ((select public.has_permission('customers.edit', 'referrals.edit')));

drop policy if exists referrers_update on public.referrers;
create policy referrers_update on public.referrers for update to authenticated
  using ((select public.has_permission('referrals.edit')))
  with check ((select public.has_permission('referrals.edit')));

-- Xoá: FK restrict ở customers / referral_payouts chặn khi còn khách / lần chi gắn vào.
drop policy if exists referrers_delete on public.referrers;
create policy referrers_delete on public.referrers for delete to authenticated
  using ((select public.has_permission('referrals.edit')));

revoke all on public.referrers from anon, authenticated;
grant select, insert, update, delete on public.referrers to authenticated;

-- ─────────────────────────── 2. Khách → người giới thiệu ───────────────────────────
alter table public.customers
  add column if not exists referrer_id uuid references public.referrers (id) on delete restrict;
create index if not exists customers_referrer_idx on public.customers (referrer_id) where referrer_id is not null;

-- Security definer: Telesales không đọc được thẻ (RLS) → kiểm "đã có thẻ" phải thấy mọi thẻ.
create or replace function public.customers_referrer_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.referrer_id is not null
     and new.referrer_id is distinct from old.referrer_id
     and not public.is_admin()
     and exists (select 1 from public.treatment_cards c where c.customer_id = old.id and c.cancelled_at is null) then
    raise exception 'referrer_locked' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.customers_referrer_guard() from public, anon, authenticated;

drop trigger if exists customers_referrer_guard on public.customers;
create trigger customers_referrer_guard before update of referrer_id on public.customers
  for each row execute function public.customers_referrer_guard();

-- ─────────────────────────── 3. Sổ chi hoa hồng ───────────────────────────
create table if not exists public.referral_payouts (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.referrers (id) on delete restrict,
  amount bigint not null check (amount > 0), -- IDR
  note text not null default '' check (length(note) <= 1000),
  paid_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);
create index if not exists referral_payouts_referrer_idx on public.referral_payouts (referrer_id, paid_at desc);
create index if not exists referral_payouts_created_by_idx on public.referral_payouts (created_by);

alter table public.referral_payouts enable row level security;

drop policy if exists referral_payouts_read on public.referral_payouts;
create policy referral_payouts_read on public.referral_payouts for select to authenticated
  using ((select public.has_permission('referrals.view')));

drop policy if exists referral_payouts_insert on public.referral_payouts;
create policy referral_payouts_insert on public.referral_payouts for insert to authenticated
  with check ((select public.has_permission('referrals.edit')) and created_by = (select auth.uid()));

-- Không sửa; ghi sai → admin xoá, ghi lại.
drop policy if exists referral_payouts_delete on public.referral_payouts;
create policy referral_payouts_delete on public.referral_payouts for delete to authenticated
  using ((select public.is_admin()));

revoke all on public.referral_payouts from anon, authenticated;
grant select, insert, delete on public.referral_payouts to authenticated;

-- ─────────────────────────── 4. Tiền thực thu của khách được giới thiệu ───────────────────────────
-- collected mỗi thẻ chưa huỷ = deposit_used + Σ payments.amount − coalesce(refund_amount, 0)
-- PHẢI KHỚP cardMoney().collected (lib/cards.ts) — sửa 1 bên thì sửa cả bên kia.
create or replace function public.referral_collected()
returns table (
  customer_id uuid, referrer_id uuid, full_name text, phone text, stage text, cards int, collected bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select k.id, k.referrer_id, k.full_name, k.phone, k.stage,
         count(c.id)::int,
         coalesce(sum(c.deposit_used
           + coalesce((select sum(p.amount) from public.treatment_card_payments p where p.card_id = c.id), 0)
           - coalesce(c.refund_amount, 0)), 0)::bigint
  from public.customers k
  left join public.treatment_cards c on c.customer_id = k.id and c.cancelled_at is null
  where k.referrer_id is not null
    and k.deleted_at is null
    and public.has_permission('referrals.view')
  group by k.id;
$$;
revoke execute on function public.referral_collected() from public, anon;
grant execute on function public.referral_collected() to authenticated;

-- Kiểm tra:
--   select policyname, cmd from pg_policies where tablename in ('referrers', 'referral_payouts') order by 1;
--   select * from public.referral_collected();  -- khi đăng nhập admin
--   Sales (không admin) đổi referrer_id của khách đã có thẻ → lỗi referrer_locked.
