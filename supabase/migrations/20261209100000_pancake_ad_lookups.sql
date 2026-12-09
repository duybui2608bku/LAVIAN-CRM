-- Cache tra ad_id khách WhatsApp qua Pancake (trang Marketing — gán khách WA vào chiến dịch FB).
-- Chạy độc lập, chạy lại an toàn. Chỉ server đọc/ghi bằng secret key (RLS bật, không policy → client bị chặn).
--   có ad_id        → dùng mãi, không tra lại
--   ad_id null      → không có QC / chưa thấy hội thoại; tra lại khi checked_at quá 6 giờ

create table if not exists public.pancake_ad_lookups (
  page_id    text        not null,             -- page Pancake, vd waba_1279140818617686
  phone      text        not null,             -- SĐT khách chuẩn 62…
  ad_id      text,                             -- lần bấm QC gần nhất lúc tra
  clicked_at timestamptz,
  checked_at timestamptz not null default now(),
  primary key (page_id, phone)
);

alter table public.pancake_ad_lookups enable row level security;
