-- Nhật ký sự kiện gửi Meta Conversions API (openspec/changes/report-kpi-truth).
-- Chạy TRƯỚC khi đưa bản app mới lên (chưa có bảng thì app vẫn gửi Meta, chỉ không ghi được trạng thái).
-- Không phụ thuộc file khác. Chạy lại an toàn. Không lưu SĐT / tên khách.

create table if not exists public.meta_events (
  event_id    text primary key,            -- "<tên sự kiện>-<id khách / lịch / thẻ>" — trùng order_id gửi Meta
  event       text not null check (event in ('Lead', 'Schedule', 'ShowUp', 'Purchase')),
  customer_id uuid not null references public.customers (id) on delete cascade,
  event_time  timestamptz not null,        -- lúc xảy ra; gửi lại vẫn dùng giờ này
  value       bigint,                      -- IDR, chỉ có ở Purchase
  status      text not null check (status in ('sent', 'failed', 'skipped')), -- skipped = thiếu cấu hình Meta
  error       text,
  attempts    int not null default 1,
  updated_at  timestamptz not null default now()
);

-- Trang Marketing đếm sự kiện chưa gửi được.
create index if not exists meta_events_unsent_idx on public.meta_events (event_time) where status <> 'sent';
create index if not exists meta_events_customer_idx on public.meta_events (customer_id);

alter table public.meta_events enable row level security;
drop policy if exists meta_events_admin_read on public.meta_events;
create policy meta_events_admin_read on public.meta_events for select to authenticated
  using ((select public.is_admin()));

revoke all on public.meta_events from anon, authenticated;
grant select on public.meta_events to authenticated;      -- RLS: chỉ quản trị viên
grant all on public.meta_events to service_role;          -- chỉ server ghi
