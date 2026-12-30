## Why

Khách đánh giá Lavian ở hai nơi: link của CRM (chấm Sales, Master, cơ sở) và Google Maps (1 số sao chung). Google Maps chưa có trong CRM, và sau này còn nguồn khác. Đánh giá viết bằng nhiều thứ tiếng trong khi người xem dùng Việt, Anh hoặc Indonesia.

## What Changes (người dùng yêu cầu 2026-12-30)

- Trang `/ratings` chia tab theo loại: **Link đánh giá** (như cũ) và mỗi nguồn ngoài một tab, trước mắt là **Google Maps**.
- Tab nguồn ngoài: nhập file Excel, lọc ngày, số sao, tìm chữ; số lượt, điểm trung bình, số đánh giá thấp; xem chi tiết.
- Nhập xong AI tự dịch sang Việt, Anh, Indonesia và lưu lại; màn hình hiện theo ngôn ngữ đang chọn.
- Nhập lại file mới: thêm người mới, cập nhật người cũ, không nhân đôi.

## Thiết kế DB

- `ratings` giữ nguyên: 3 mục sao, gắn nhân viên và lịch hẹn.
- `review_sources`: danh sách nguồn ngoài. Thêm nguồn = thêm 1 dòng, không sửa mã.
- `external_reviews`: mọi đánh giá từ nguồn ngoài, 1 số sao, gắn `source`. `translations` là jsonb `{vi,en,id}`, `null` = chờ dịch.
- Không gộp chung một bảng: đánh giá ngoài không có nhân viên và chỉ có 1 số sao, gộp thì hơn nửa số cột luôn trống và mất ràng buộc `not null`.

**Không làm:** tự lấy đánh giá từ Google (cần quyền Google Business Profile API); trả lời đánh giá từ CRM; dịch góp ý của tab Link đánh giá.

## Impact

- DB: `supabase/migrations/20261230100000_external_reviews.sql`, chạy TRƯỚC khi đưa bản app mới lên.
- `app/(app)/ratings/*`, `components/ratings/*`, `lib/{external-reviews,external-reviews-server,assistant-knowledge}.ts`, `hooks/use-range-nav.ts`, `messages/*.json`
- Tên người đánh giá chỉ nằm trong DB, không đưa file Excel vào repo (repo công khai).
