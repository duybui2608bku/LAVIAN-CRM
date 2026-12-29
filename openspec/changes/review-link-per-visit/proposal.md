## Why

Link `/review` hiện dùng chung cho mọi khách: khách phải tự tìm và chọn đúng Sales, đúng Master của mình, dễ chọn nhầm hoặc bỏ dở. CRM đã biết ai phục vụ lịch đó.

## What Changes (người dùng yêu cầu 2026-12-29)

- Bảng Booking Management (`/customers/bookings`) thêm cột **Link đánh giá**: icon copy, bấm là copy link riêng của lịch đó. Chỉ lịch đã mua (có thẻ chưa huỷ) mới có icon, lịch khác hiện "—".
- Mở link riêng: Sales và Master của lịch hiện sẵn, khách chỉ chấm sao. Lịch thiếu Sales hoặc Master thì khách tự chọn riêng mục còn thiếu.
- Mỗi link gửi được 1 lượt. Mở lại sau khi gửi thì hiện màn hình cảm ơn.
- Lượt đánh giá từ link riêng ghi lại lịch hẹn (`ratings.appointment_id`).

**Không đổi:** link dùng chung `/review` ở menu tài khoản vẫn chạy như cũ, ẩn danh.

## Impact

- DB: thêm cột `ratings.appointment_id` (`supabase/migrations/20261229100000_ratings_appointment.sql`), chạy TRƯỚC khi đưa bản app mới lên.
- `app/review/*`, `components/ratings/review-form.tsx`, `components/appointments/bookings-manager.tsx`, `lib/ratings-server.ts`, `lib/assistant-knowledge.ts`, `messages/*.json`
