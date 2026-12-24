## Why

Xác nhận lịch (`booking_confirm`, Telesales chọn) và trạng thái đến (`visit_status`, Sales đổi) là 2 cột riêng. Telesales chưa bấm xác nhận mà khách đã đến thì lịch hiện Đã đến nhưng vẫn Chờ xác nhận, và ô xác nhận ở Booking Management đã khoá. Ngày 2026-12-24 có 166 / 270 lịch CRM đã đến bị như vậy.

## What Changes (người dùng chốt 2026-12-24)

- `confirmStatus`: khách đã đến (Đã đến / Đang thực hiện / Đã thực hiện) = Đã xác nhận.
- Áp dụng mọi nơi dùng hàm này: cột, bộ lọc và nhóm Xác nhận lịch ở Sales Management, drawer lịch hẹn, Báo cáo Telesales.
- Số "Đã xác nhận" trong Báo cáo Telesales tăng, kể cả các kỳ trước.

Không đổi DB: `booking_confirm` giữ nguyên lựa chọn của Telesales, nhật ký lịch không đổi.

## Impact

`lib/kpi.ts`, spec `appointments-status`.
