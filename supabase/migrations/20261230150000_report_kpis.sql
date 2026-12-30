-- KPI của trang Báo cáo (openspec/changes/reports-overview-kpi): quản trị viên đặt theo tháng, tháng chưa đặt lấy tháng gần nhất trước đó.
-- Chạy TRƯỚC khi đưa bản app mới lên. Phụ thuộc is_admin() (20261130100000), has_permission() (20261227150000). Chạy lại an toàn.

create table if not exists public.report_kpis (
  month      date not null check (extract(day from month) = 1),
  metric     text not null check (metric ~ '^[a-zA-Z]{1,40}$'),   -- danh sách ở lib/report-kpi.ts; thêm chỉ số không cần sửa DB
  target     numeric check (target > 0),                          -- tiền: Rupiah; tỉ lệ: 0.12 = 12%; null = từ tháng này thôi đặt KPI
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references public.profiles (id) on delete set null,
  primary key (month, metric)
);
create index if not exists report_kpis_updated_by_idx on public.report_kpis (updated_by);

alter table public.report_kpis enable row level security;
drop policy if exists report_kpis_select on public.report_kpis;
create policy report_kpis_select on public.report_kpis for select to authenticated
  using ((select public.has_permission('reports.view')));
drop policy if exists report_kpis_insert on public.report_kpis;
create policy report_kpis_insert on public.report_kpis for insert to authenticated
  with check ((select public.is_admin()));
drop policy if exists report_kpis_update on public.report_kpis;
create policy report_kpis_update on public.report_kpis for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on public.report_kpis from anon, authenticated;
grant select, insert, update on public.report_kpis to authenticated;
grant select, insert, update, delete on public.report_kpis to service_role;

notify pgrst, 'reload schema';
