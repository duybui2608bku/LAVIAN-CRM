-- Trợ lý CRM (openspec/changes/crm-assistant): lưu từng lượt hỏi đáp để nhân viên xem lại, quản trị viên biết trợ lý còn thiếu kiến thức gì.
-- Chạy TRƯỚC khi đưa bản app mới lên. Phụ thuộc hàm is_admin() (20261130100000). Chạy lại an toàn.

create table if not exists public.assistant_messages (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  question   text not null,                          -- đã che SĐT, email, link
  status     text not null check (status in ('answer', 'restricted', 'unknown', 'off_topic', 'greeting')),
  answer     text not null default '',               -- trống = giao diện hiện câu cố định theo status
  sources    text[] not null default '{}',           -- id chủ đề đã dùng → link trang liên quan
  created_at timestamptz not null default now(),
  cleared_at timestamptz                             -- người hỏi đã xoá khỏi khung chat; quản trị viên vẫn thấy
);
create index if not exists assistant_messages_user_idx on public.assistant_messages (user_id, created_at desc);
create index if not exists assistant_messages_created_idx on public.assistant_messages (created_at desc);

-- Chỉ đọc: của mình, quản trị viên đọc hết. Ghi chỉ qua server (secret key), nên không ai sửa câu hỏi hay chèn câu trả lời giả.
alter table public.assistant_messages enable row level security;
drop policy if exists assistant_messages_select on public.assistant_messages;
create policy assistant_messages_select on public.assistant_messages for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

revoke all on public.assistant_messages from anon, authenticated;
grant select on public.assistant_messages to authenticated;
grant select, insert, update, delete on public.assistant_messages to service_role;
