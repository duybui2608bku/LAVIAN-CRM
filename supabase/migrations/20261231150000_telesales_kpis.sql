-- KPI Telesales ở tab KPI của trang Hiệu suất cá nhân (openspec/changes/telesales-kpi-tab): quản trị viên đặt theo tháng cho cả đội và từng người,
-- tháng chưa đặt lấy tháng gần nhất trước đó. Tách khỏi report_kpis vì Tin nhắn ở đây đếm khách SMAX, trang Báo cáo đếm tin nhắn quảng cáo.
-- Chạy TRƯỚC khi đưa bản app mới lên. Phụ thuộc is_admin() (20261130100000), has_permission() (20261227150000). Chạy lại an toàn.

create table if not exists public.telesales_kpis (
  month      date not null check (extract(day from month) = 1),
  staff_id   uuid references public.profiles (id) on delete cascade,  -- null = mục tiêu cả đội
  metric     text not null check (metric ~ '^[a-zA-Z]{1,40}$'),       -- danh sách ở lib/telesales-kpi.ts; thêm chỉ số không cần sửa DB
  target     numeric check (target > 0),                              -- tỉ lệ: 0.15 = 15%; null = từ tháng này thôi đặt KPI
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references public.profiles (id) on delete set null,
  constraint telesales_kpis_key unique nulls not distinct (month, staff_id, metric)
);
create index if not exists telesales_kpis_staff_id_idx on public.telesales_kpis (staff_id);
create index if not exists telesales_kpis_updated_by_idx on public.telesales_kpis (updated_by);

alter table public.telesales_kpis enable row level security;
-- Telesales chỉ đọc mục tiêu của mình; Trưởng nhóm và quản trị viên đọc hết.
drop policy if exists telesales_kpis_select on public.telesales_kpis;
create policy telesales_kpis_select on public.telesales_kpis for select to authenticated
  using (staff_id = (select auth.uid()) or (select public.has_permission('telesales.view')));
drop policy if exists telesales_kpis_insert on public.telesales_kpis;
create policy telesales_kpis_insert on public.telesales_kpis for insert to authenticated
  with check ((select public.is_admin()));
drop policy if exists telesales_kpis_update on public.telesales_kpis;
create policy telesales_kpis_update on public.telesales_kpis for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on public.telesales_kpis from anon, authenticated;
grant select, insert, update on public.telesales_kpis to authenticated;
grant select, insert, update, delete on public.telesales_kpis to service_role;

notify pgrst, 'reload schema';
