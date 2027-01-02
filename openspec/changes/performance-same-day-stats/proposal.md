# Hiệu suất cá nhân: Lịch hẹn, Khách đến theo ngày hẹn và trong ngày

## Why
Xem 1 ngày, tab Tổng quan hiện 3 lịch hẹn, 0 khách đến trong khi Quản lý bán hàng có 27 lịch, 5 khách đến, vì chỉ tính Booking tạo trong kỳ. Chủ dự án yêu cầu (02/01/2027) tách số trong ngày và số toàn bộ.

## What Changes
- Lịch hẹn, Khách đến và các kết quả đếm mọi lịch có ngày hẹn trong kỳ; biểu đồ, Báo cáo lịch hẹn, Chi tiết từng ngày cùng cách đếm.
- Thêm ô Lịch hẹn trong ngày, Khách đến trong ngày: lịch tạo đúng ngày hẹn.
- Thay phần trang Hiệu suất cá nhân trong `appointment-child-of-booking`. Bảng Hiệu suất nhân viên Telesales (trang này, Báo cáo Telesales, Báo cáo) cũng đếm theo ngày hẹn.

## Impact
- `lib/{telesales-personal,telesales-report,kpi}.ts`, `app/(app)/customers/performance/actions.ts`, `components/reports/telesales-personal-view.tsx`, `messages/*.json`, `lib/assistant-knowledge.ts`. Không đổi DB.
