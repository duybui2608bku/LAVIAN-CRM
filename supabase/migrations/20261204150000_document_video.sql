-- Migration: Tài liệu kèm video hướng dẫn
--
-- Mục đích:
--   - public.documents.video_path: object name của 1 file MP4 trong bucket private `documents` (null = không có video).
--   - Bucket `documents` nhận thêm video/mp4, giới hạn 50MB/file (giới hạn upload của gói Supabase hiện tại).
--   - Policy đọc file: người xem được tài liệu thì đọc được cả PDF lẫn video của nó.
-- Thứ tự: SAU 20261117090000_documents.sql. Chạy lại an toàn.

begin;

alter table public.documents add column if not exists video_path text;

update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array['application/pdf', 'video/mp4']
where id = 'documents';

-- `name` = storage.objects.name (documents không có cột name).
drop policy if exists documents_files_read on storage.objects;
create policy documents_files_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'documents'
    and exists (select 1 from public.documents d where d.pdf_path = name or d.video_path = name)
  );

commit;

-- Rollback (tham khảo):
--   alter table public.documents drop column if exists video_path;
--   update storage.buckets set file_size_limit = 31457280, allowed_mime_types = array['application/pdf'] where id = 'documents';
--   (tạo lại documents_files_read chỉ với d.pdf_path = name)
