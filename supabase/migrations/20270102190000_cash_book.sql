-- Sổ thu chi ở /finance (openspec/changes/cash-book): tồn quỹ đầu tháng và Chi khác do quản trị viên nhập. Mọi số là Rupiah.
-- Chạy TRƯỚC khi đưa bản app mới lên. Phụ thuộc is_admin() (20261130100000). Chạy lại an toàn.

-- 1. Tiền đang có lúc bắt đầu ngày 1 của tháng. Tháng không nhập thì lấy tồn cuối tháng trước chạy tiếp.
create table if not exists public.cash_openings (
  month      date primary key check (extract(day from month) = 1),
  amount     numeric(14,0) not null check (amount >= 0),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references public.profiles (id) on delete set null
);
create index if not exists cash_openings_updated_by_idx on public.cash_openings (updated_by);

-- 2. Chi khác (ngoài quảng cáo).
create table if not exists public.expenses (
  id         uuid primary key default gen_random_uuid(),
  spent_on   date not null,
  category   text not null check (category ~ '^[a-zA-Z]{1,40}$'), -- danh sách ở lib/cash-book.ts; thêm danh mục không cần sửa DB
  amount     numeric(14,0) not null check (amount > 0),
  content    text not null default '' check (char_length(content) <= 1000),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null
);
create index if not exists expenses_spent_on_idx on public.expenses (spent_on);
create index if not exists expenses_created_by_idx on public.expenses (created_by);

-- 3. Chỉ quản trị viên đọc và ghi.
alter table public.cash_openings enable row level security;
alter table public.expenses enable row level security;
drop policy if exists cash_openings_admin on public.cash_openings;
create policy cash_openings_admin on public.cash_openings for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists expenses_admin on public.expenses;
create policy expenses_admin on public.expenses for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on public.cash_openings, public.expenses from anon, authenticated;
grant select, insert, update, delete on public.cash_openings, public.expenses to authenticated, service_role;

notify pgrst, 'reload schema';
