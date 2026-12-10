## Why

Nhân viên dùng CRM bằng 3 ngôn ngữ (Tiếng Việt / English / Bahasa Indonesia) nhưng tài liệu chỉ có 1 bản.
Tài liệu cần tự hiện đúng ngôn ngữ người dùng đang chọn ở góc trên, không phải tạo 3 tài liệu riêng.

## What Changes

- DB: `documents.title_en`, `title_id` (text) + `content_en`, `content_id` (jsonb Tiptap), đều nullable.
  Cột gốc `title` / `content` = bản tiếng Việt. Migration `20261210160000_document_i18n.sql`.
- Hiển thị (trang xem, cây tài liệu, danh sách): chọn bản theo locale `next-intl`; thiếu bản dịch → bản tiếng Việt.
- **Tài liệu có video giữ 1 ngôn ngữ** (video chỉ có 1 lời đọc): luôn hiện bản gốc, không lưu bản dịch.
- Trang sửa: thanh chọn ngôn ngữ (Tiếng Việt · English · Indonesia) trên ô tiêu đề — mỗi ngôn ngữ 1 tiêu đề + 1 nội dung;
  tiếng Việt bắt buộc, 2 bản kia tuỳ chọn. Có video → ẩn thanh ngôn ngữ.
- Nội dung: dịch "Hướng dẫn Nghỉ phép & Duyệt đơn nghỉ" sang EN + ID (tài liệu duy nhất không có video).

## Impact

- `supabase/migrations/20261210160000_document_i18n.sql`, `types/document.ts`, `lib/document-categories.ts`,
  `app/(app)/documents/{actions.ts,page.tsx,[id]/page.tsx,[id]/edit/page.tsx}`, `components/documents/document-editor.tsx`,
  `messages/{vi,en,id}.json`, `docs/user-guide/leave-guide.{en,id}.md`, `docs/user-guide/tools/make_seed.py`.
- Thứ tự: chạy migration → deploy code → đổ bản dịch.
- Thông báo "tài liệu mới" vẫn ghi tiêu đề tiếng Việt (snapshot lúc tạo) — chấp nhận.
