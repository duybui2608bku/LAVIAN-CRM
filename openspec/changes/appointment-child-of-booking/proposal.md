# Lịch hẹn là con của Booking

## Why
Chủ dự án yêu cầu (30/12/2026): phân biệt Booking (theo ngày tạo) với Lịch hẹn. Tháng 1 tạo 15 Booking, 7 lịch hẹn trong tháng 1 thì Booking 15, Lịch hẹn 7. Lịch hẹn lấy ra từ chính số Booking đó, không trừ khỏi Booking.

## What Changes
- Trang Báo cáo: bỏ ô Tiềm năng, thêm ô Lịch hẹn sau Booking có cọc, kèm phần trăm chia Booking.
- Bảng Hiệu suất nhân viên Telesales: Lịch hẹn và mọi cột kết quả chỉ tính Booking tạo trong kỳ (trước đây gồm cả Booking kỳ trước hẹn trong kỳ này).
- Ô Đã đến, Hủy / Đổi lịch, Không đến giữ cách đếm theo ngày hẹn.

## Impact
- `lib/{kpi,reports,telesales-report,assistant-knowledge}.ts`, `app/(app)/reports/actions.ts`, `components/reports/reports-view.tsx`, `messages/*.json`. Không đổi DB.
- Bảng dùng chung nên Báo cáo Telesales đổi theo. Trang Hiệu suất cá nhân (`lib/telesales-personal.ts`) tính cùng cách, khách đến từ Booking kỳ trước không tính.
