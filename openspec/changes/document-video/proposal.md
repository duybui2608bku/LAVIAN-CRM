## Why

Nhân viên Telesales / Sales (Indonesia) học dùng CRM nhanh nhất bằng video ngắn + tài liệu tra cứu ngay trong mục Tài liệu.
Bản PDF cũ khó đọc trên điện thoại và tách rời video.

## What Changes

- DB: `documents.video_path text` (MP4 trong bucket private `documents`); bucket nhận thêm `video/mp4`, giới hạn 50MB;
  policy đọc file cho cả `pdf_path` lẫn `video_path`. Migration `20261204150000_document_video.sql`.
- Trang sửa tài liệu: ô tải video (dùng chung component với ô PDF).
- Trang xem: video (link ký 6 giờ) đầu bài; link `#t=95` / `#t=1:35` trong nội dung = chip mốc thời gian, bấm để tua + phát.
  Rich text: blockquote thành khung ghi chú, số thứ tự danh sách màu chính.
- Danh sách: icon video trên thẻ.
- Nội dung: 2 hướng dẫn tiếng Indonesia (Telesales, Sales) viết bằng Markdown (`docs/user-guide/*.id.md`) →
  JSON Tiptap (`tools/md2tiptap.py`) → seed `20261204150100_seed_user_guides.sql` (danh mục Đào tạo, bộ phận + leader).

## Impact

- `supabase/migrations/20261204150000_document_video.sql`, `supabase/migrations/20261204150100_seed_user_guides.sql`,
  `types/document.ts`, `app/(app)/documents/{actions.ts,page.tsx,[id]/page.tsx,[id]/edit/page.tsx}`,
  `components/documents/{document-editor,document-view,documents-list}.tsx`, `app/globals.css`, `messages/{en,vi}.json`.
- Thứ tự: chạy migration video → upload 2 MP4 vào `documents/guides/` → chạy seed → deploy code.
