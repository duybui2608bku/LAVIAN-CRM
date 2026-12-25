-- Lý do khách tiềm năng chưa đặt lịch (openspec/changes/potential-reason-check): kết quả AI đọc tin nhắn SMAX.
-- Chạy TRƯỚC khi đưa bản app mới lên. Phụ thuộc 20261122130000 (hàm has_permission). Chạy lại an toàn.

create table if not exists public.potential_checks (
  customer_id uuid primary key references public.customers (id) on delete cascade, -- 1 dòng / khách, phân tích lại thì ghi đè
  verdict     text not null check (verdict in (
    'ready', 'unanswered', 'not_invited',
    'price', 'location', 'timing', 'deciding', 'concern', 'competitor', 'postponed', 'not_fit',
    'silent', 'unclear', 'no_chat')),
  reason_vi   text not null default '',
  reason_en   text not null default '',
  evidence    jsonb not null default '[]'::jsonb check (jsonb_typeof(evidence) = 'array'), -- tin gốc [{id,out,text,at,via}]
  model       text,
  checked_by  uuid references public.profiles (id) on delete set null,
  checked_at  timestamptz not null default now()
);
create index if not exists potential_checks_checked_by_idx on public.potential_checks (checked_by);

alter table public.potential_checks enable row level security;
drop policy if exists potential_checks_select on public.potential_checks;
create policy potential_checks_select on public.potential_checks for select to authenticated
  using ((select public.has_permission('telesales.view')));
drop policy if exists potential_checks_insert on public.potential_checks;
create policy potential_checks_insert on public.potential_checks for insert to authenticated
  with check ((select public.has_permission('telesales.view')));
drop policy if exists potential_checks_update on public.potential_checks;
create policy potential_checks_update on public.potential_checks for update to authenticated
  using ((select public.has_permission('telesales.view')))
  with check ((select public.has_permission('telesales.view')));

revoke all on public.potential_checks from anon, authenticated;
grant select, insert, update on public.potential_checks to authenticated;
