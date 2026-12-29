## Why

Trang Khách hàng có cột **Trạng thái Sales**, Booking Management (`/customers/bookings`) thì không. Telesales chỉ thấy "Đã đến", không biết khách đang làm, đã làm hay đến mà không mua.

## What Changes (người dùng yêu cầu 2026-12-29)

- Thêm cột **Trạng thái Sales** ngay sau cột Trạng thái, hiện `visit_status` của chính lịch ở dòng đó (trang Khách hàng lấy lịch gần nhất).
- Chỉ xem: Sales vẫn đổi ở trang Lịch hẹn. Cột Trạng thái (xác nhận lịch của Telesales) giữ nguyên.
- Lịch **Đã đến** mà đã bán thẻ (thẻ chưa huỷ) hiện **Đã mua**, ở Quản lý bán hàng (bảng, bộ lọc, drawer, điện thoại), Khách hàng, Booking và hồ sơ 360°. Đang / Đã thực hiện giữ nguyên.

Không đổi DB: Đã mua suy ra lúc hiện (`shownVisitStatus`), nên huỷ thẻ thì tự về Đã đến và số liệu báo cáo không đổi. Khách mua là khách đã đến: lọc Đã đến gồm cả Đã mua (`matchesVisitStatus`). Telesales không đọc được bảng thẻ, nên server đọc hộ và chỉ trả lịch nào có thẻ (`lib/sold-appointments.ts`).

## Impact

`components/appointments/*`, `components/customers/*`, `app/(app)/{appointments,customers,cards}`, `lib/{appointments,sold-appointments,assistant-knowledge}.ts`, `types/appointment.ts`, `messages/*.json`.
