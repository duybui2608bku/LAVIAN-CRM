-- Đánh giá từ nguồn ngoài CRM (openspec/changes/external-reviews): Google Maps, sau này thêm nguồn khác.
-- Đánh giá gửi từ link /review vẫn ở bảng ratings (3 mục sao, gắn nhân viên).
-- Chạy TRƯỚC khi đưa bản app mới lên. Phụ thuộc hàm is_admin() (20261130100000). Chạy lại an toàn.

-- Thêm nguồn = thêm 1 dòng, trang /ratings tự có thêm tab:
--   insert into public.review_sources (key, name, sort) values ('facebook', 'Facebook', 2);
create table if not exists public.review_sources (
  key  text primary key check (key ~ '^[a-z0-9_]+$' and key <> 'link'),   -- 'link' = tab đánh giá của CRM
  name text not null,                -- tên thương hiệu, không cần dịch
  sort smallint not null default 0
);
insert into public.review_sources (key, name, sort) values ('google_maps', 'Google Maps', 1)
on conflict (key) do nothing;

create table if not exists public.external_reviews (
  id            uuid primary key default gen_random_uuid(),
  source        text not null references public.review_sources (key) on update cascade,
  author        text not null check (author <> ''),
  author_no     smallint not null default 1,      -- người trùng tên trong cùng nguồn: 1, 2… tính từ cũ đến mới
  author_info   text not null default '',         -- vd "Local Guide · 56 bài đánh giá"
  stars         smallint not null check (stars between 1 and 5),
  reviewed_on   date not null,                    -- Google chỉ ghi "2 tháng trước" nên là ngày ước tính
  content       text not null default '',
  details       text not null default '',         -- dịch vụ, chi tiêu, không khí…
  reply         text not null default '',         -- cơ sở trả lời
  -- {"vi":{"content":"","details":"","reply":"","author_info":""},"en":{…},"id":{…}}; null = chờ dịch
  translations  jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (source, author, author_no)
);
create index if not exists external_reviews_date_idx on public.external_reviews (source, reviewed_on desc);

-- Chỉ quản trị viên đọc. Ghi chỉ qua server (secret key), như bảng ratings.
alter table public.review_sources enable row level security;
alter table public.external_reviews enable row level security;
drop policy if exists review_sources_select on public.review_sources;
create policy review_sources_select on public.review_sources for select to authenticated
  using ((select public.is_admin()));
drop policy if exists external_reviews_select on public.external_reviews;
create policy external_reviews_select on public.external_reviews for select to authenticated
  using ((select public.is_admin()));

revoke all on public.review_sources, public.external_reviews from anon, authenticated;
grant select on public.review_sources, public.external_reviews to authenticated;
grant select, insert, update, delete on public.review_sources, public.external_reviews to service_role;

notify pgrst, 'reload schema';
