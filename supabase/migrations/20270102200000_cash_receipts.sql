-- Đối chiếu tiền thu ở /finance (openspec/changes/receipt-reconciliation): tiền thật về, nhập tay theo ngày và phương thức. Mọi số là Rupiah.
-- Chạy TRƯỚC khi đưa bản app mới lên. Phụ thuộc is_admin() (20261130100000). Chạy lại an toàn.

-- 1. Mỗi ngày, mỗi phương thức 1 dòng.
create table if not exists public.cash_receipts (
  day        date not null,
  method     text not null check (method in ('cash', 'bank', 'card')), -- khớp treatment_card_payments.method
  received   numeric(14,0) not null default 0,                         -- thực nhận, đã trừ tiền hoàn khách nên có thể âm
  fee        numeric(14,0) not null default 0 check (fee >= 0),        -- phí đã trừ trước khi tiền về
  pending    numeric(14,0) not null default 0 check (pending >= 0),    -- còn chờ về lúc hết ngày
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references public.profiles (id) on delete set null,
  primary key (day, method)
);
create index if not exists cash_receipts_updated_by_idx on public.cash_receipts (updated_by);

-- 2. Chỉ quản trị viên đọc và ghi.
alter table public.cash_receipts enable row level security;
drop policy if exists cash_receipts_admin on public.cash_receipts;
create policy cash_receipts_admin on public.cash_receipts for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.cash_receipts from anon, authenticated;
grant select, insert, update, delete on public.cash_receipts to authenticated, service_role;

-- 3. Gỡ 2 bảng của sổ thu chi cũ (20270102190000). Bảng nào đã có dữ liệu thì giữ lại.
do $$
declare
  t text;
  has_rows boolean;
begin
  foreach t in array array['cash_openings', 'expenses'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('select exists (select 1 from public.%I)', t) into has_rows;
    if has_rows then raise notice 'Giữ lại public.% vì đã có dữ liệu', t;
    else execute format('drop table public.%I', t);
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
