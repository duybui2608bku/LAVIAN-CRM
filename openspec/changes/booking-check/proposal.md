## Why

Telesales Leader phải mở từng hội thoại SMAX để biết lịch hẹn có thật hay "booking ảo" (Telesales tạo lịch khi khách chưa đồng ý). 30 ngày qua có 565 lịch, ngày nhiều nhất 53, không đọc xuể. 210 lịch đã qua ngày hẹn mà khách vẫn Chưa đến.

## What Changes

- Tab mới **Kiểm tra booking** trong Quản lý đặt lịch (`/customers/bookings/check`), chỉ Telesales Leader và quản trị viên (quyền `telesales.view`).
- Bấm nút, AI đọc tin nhắn SMAX quanh lúc tạo lịch và xếp mỗi lịch: Khách đã đồng ý / Chưa rõ / Chưa đồng ý / Không có tin của khách, kèm lý do và tin nhắn làm bằng chứng.
- Leader xem bằng chứng rồi tự kết luận Thật hoặc Ảo. AI chỉ gợi ý.
- Bảng tổng theo từng Telesales trong khoảng ngày.
- AI: Beeknoee, model miễn phí `bee-tok/deepseek-v4.1-flash-1214`.

Không làm: tự huỷ lịch, trừ booking ảo khỏi KPI, tự chạy hằng ngày, báo cho Telesales bị nghi.

## Capabilities

### New Capabilities
- `booking-check`: kiểm tra lịch hẹn bằng tin nhắn của khách.

### Modified Capabilities

## Impact

- Migration `20261221150000_booking_checks.sql` (bảng mới), chạy trước khi deploy.
- Biến môi trường server `BEEKNOEE_API_KEY` (local + Vercel).
- Nội dung chat được gửi cho bên thứ ba Beeknoee; SĐT, email, link, dãy số dài được che trước khi gửi.
