-- Migration: Tài liệu đa ngôn ngữ (openspec `document-i18n`)
--
-- Mục đích: mỗi tài liệu có thêm bản English / Bahasa Indonesia, trang xem tự chọn theo ngôn ngữ người dùng đang dùng.
--   - Cột gốc title / content = bản tiếng Việt (bắt buộc như cũ).
--   - title_en, title_id, content_en, content_id: bản dịch, null = chưa dịch → app hiện bản tiếng Việt.
--   - Tài liệu có video giữ 1 ngôn ngữ (app không đọc / không lưu bản dịch khi có video_path).
-- Thứ tự: SAU 20261204150000_document_video.sql. Chạy lại an toàn. RLS / grant theo bảng nên không cần đổi.

begin;

alter table public.documents
  add column if not exists title_en   text,
  add column if not exists title_id   text,
  add column if not exists content_en jsonb,
  add column if not exists content_id jsonb;

commit;

-- Rollback (tham khảo):
--   alter table public.documents drop column if exists title_en, drop column if exists title_id,
--     drop column if exists content_en, drop column if exists content_id;
