## Why

DB còn bảng, cột của các tính năng đã gỡ hoặc đã chuyển chỗ. Người dùng yêu cầu 2026-12-29: kiểm tra và xoá hết phần không dùng nữa.

## What Changes

Đã đối chiếu mọi bảng, cột ở schema `public` với code, hàm, view, trigger, policy, cron và dữ liệu thật.

| Xoá | Lý do |
|---|---|
| Bảng `customer_reminders` | 0 dòng, giao diện nhắc hẹn gỡ 12/12/2026 |
| Bảng `appointment_performers` | 0 dòng, không có chỗ nhập |
| Bảng `appointment_photos` | 0 dòng, ảnh B/A nằm ở tour |
| `customers.rating` | 0 khách có giá trị, ô nhập đã ẩn |
| `customers.voucher_code`, `voucher_date` | 46 mã, đều có trong bảng `vouchers` |
| `clinic_appointments.service_ids` | rỗng ở mọi lịch, không có chỗ nhập |
| `customer_portrait_entries.message_ref` | luôn null |

Kèm hàm, trigger, policy, cron chỉ phục vụ các bảng trên. Popup 360° bỏ khung "Việc tiếp theo" vì chỉ đọc `customer_reminders`.

**Giữ lại:** `customers.tags` (lead-form vẫn ghi, 1.014 khách có tag, chưa màn nào đọc), `sheet_ref` / `sheet_sessions` (dữ liệu sheet tạm tắt), `care_checkins.kind` (hàm `journey_due_source` còn đọc), các tính năng đang chạy nhưng chưa ai dùng (hoàn tiền, nhu cầu khách, góp ý, đánh giá).

## Impact

Phải lên code trước, chạy migration sau: bản code cũ còn đọc các cột này.
