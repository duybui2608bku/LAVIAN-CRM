-- Kiểm tra booking ảo (openspec/changes/booking-check): kết quả AI đọc tin nhắn + kết luận của Telesales Leader.
-- Chạy TRƯỚC khi đưa bản app mới lên. Phụ thuộc 20261122130000 (hàm has_permission). Chạy lại an toàn.

create table if not exists public.booking_checks (
  appointment_id uuid primary key references public.clinic_appointments (id) on delete cascade, -- 1 dòng / lịch, kiểm tra lại thì ghi đè
  verdict        text check (verdict in ('agreed', 'unclear', 'not_agreed', 'no_chat')),         -- null = leader kết luận khi chưa chạy AI
  reason_vi      text,
  reason_en      text,
  evidence       jsonb not null default '[]'::jsonb check (jsonb_typeof(evidence) = 'array'),     -- tin gốc [{id,out,text,at}]
  checked_for    timestamptz,                                                                      -- giờ hẹn lúc kiểm tra; lịch đổi giờ → kết quả cũ
  model          text,
  checked_by     uuid references public.profiles (id) on delete set null,
  checked_at     timestamptz,
  review         text check (review in ('real', 'fake')),
  reviewed_by    uuid references public.profiles (id) on delete set null,
  reviewed_at    timestamptz
);
create index if not exists booking_checks_checked_by_idx on public.booking_checks (checked_by);
create index if not exists booking_checks_reviewed_by_idx on public.booking_checks (reviewed_by);

alter table public.booking_checks enable row level security;
drop policy if exists booking_checks_select on public.booking_checks;
create policy booking_checks_select on public.booking_checks for select to authenticated
  using ((select public.has_permission('telesales.view')));
drop policy if exists booking_checks_insert on public.booking_checks;
create policy booking_checks_insert on public.booking_checks for insert to authenticated
  with check ((select public.has_permission('telesales.view')));
drop policy if exists booking_checks_update on public.booking_checks;
create policy booking_checks_update on public.booking_checks for update to authenticated
  using ((select public.has_permission('telesales.view')))
  with check ((select public.has_permission('telesales.view')));

revoke all on public.booking_checks from anon, authenticated;
grant select, insert, update on public.booking_checks to authenticated;
