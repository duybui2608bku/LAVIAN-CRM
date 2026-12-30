# Bảng Telesales thêm cột Khách đến / Data

## Why
Chủ dự án yêu cầu (30/12/2026): cần thấy ngay mỗi Telesales đưa được bao nhiêu phần trăm data tới cơ sở.

## What Changes
- Cột cuối nhóm Kết quả lịch hẹn: **Khách đến / Data** = Khách đến chia Tin nhắn mới (Data, khách mới SMAX theo tag tên). Chỉ hiện phần trăm, sắp xếp được.
- Có ở Báo cáo Telesales, trang Báo cáo và bản điện thoại (chung một bảng).

## Impact
- `components/reports/telesales-report-view.tsx`, `lib/assistant-knowledge.ts`, `messages/*.json`. Không đổi DB.
