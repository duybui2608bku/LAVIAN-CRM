-- Đánh giá của khách (openspec/changes/customer-ratings): khách mở /review không cần đăng nhập, chấm Sales, Master, cơ sở.
-- Chạy TRƯỚC khi đưa bản app mới lên. Phụ thuộc hàm is_admin() (20261130100000). Chạy lại an toàn.

create table if not exists public.ratings (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  -- Server bắt buộc chọn. Cho phép null để xoá tài khoản nhân viên không làm mất đánh giá.
  sales_id       uuid references public.profiles (id) on delete set null,
  sales_stars    smallint not null check (sales_stars between 1 and 5),
  sales_comment  text not null default '' check (char_length(sales_comment) <= 500),
  master_id      uuid references public.profiles (id) on delete set null,
  master_stars   smallint not null check (master_stars between 1 and 5),   -- chất lượng sản phẩm & thái độ Master
  master_comment text not null default '' check (char_length(master_comment) <= 500),
  place_stars    smallint not null check (place_stars between 1 and 5),    -- trải nghiệm tại cơ sở
  place_comment  text not null default '' check (char_length(place_comment) <= 500),
  -- Nhật ký
  locale         text not null default '',   -- ngôn ngữ khách đang xem: vi / en / id
  device         text not null default '',   -- vd "iPhone · iOS · Mobile Safari"
  ip_hash        text not null default ''    -- mã băm IP, chỉ để giới hạn số lượt; không lưu IP
);
create index if not exists ratings_created_idx on public.ratings (created_at desc);
create index if not exists ratings_sales_idx on public.ratings (sales_id, created_at desc);
create index if not exists ratings_master_idx on public.ratings (master_id, created_at desc);
create index if not exists ratings_ip_idx on public.ratings (ip_hash, created_at desc);

-- Chỉ quản trị viên đọc. Ghi chỉ qua server (secret key): khách không gọi thẳng API để chèn hay đọc được.
alter table public.ratings enable row level security;
drop policy if exists ratings_select on public.ratings;
create policy ratings_select on public.ratings for select to authenticated
  using ((select public.is_admin()));

revoke all on public.ratings from anon, authenticated;
grant select on public.ratings to authenticated;
grant select, insert, update, delete on public.ratings to service_role;

notify pgrst, 'reload schema';
