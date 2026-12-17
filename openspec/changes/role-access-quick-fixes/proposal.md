## Why

Các lỗi nhỏ nhân viên gặp hằng ngày, mỗi lỗi sửa vài dòng, không cần đổi DB lớn (đã đối chiếu mã):

- Sales gõ SĐT rồi "Tạo nhanh" → số rơi vào ô **Tên** (regex mất dấu `\`: `appointments-manager.tsx:436`).
- Sales tạo nhanh khách: ô Người giới thiệu luôn báo không có quyền (`referrals/actions.ts`).
- Telesales mở lịch hẹn luôn thấy lỗi quyền ở "Lịch sử thay đổi" (`getAppointmentLogs` đòi `appointments.view`). Sales mở tour từ thẻ cũng bị với `getTourHistory`.
- Thông báo của Telesales dẫn tới trang chung, không tới đúng khách.
- Nút xoá ảnh chỉ hiện khi rê chuột → không dùng được trên điện thoại. Hai tab dưới cùng sáng ở `/customers/potential`.

## What Changes

- Sửa regex; mở quyền đọc/thêm người giới thiệu cho `appointments.edit` (action + RLS).
- `getAppointmentLogs` nhận thêm `customers.view`; `getTourHistory` nhận thêm `cards.view` (khớp RLS đang có).
- Thông báo cho Telesales kèm `?customer=`; trang Đặt lịch và Khách hàng mở đúng khách.
- Nút xoá ảnh hiện trên máy cảm ứng; tab dưới so theo mục đang chọn.
- Trang "Đến hạn liệu trình": nút Đặt lịch mở form tạo lịch điền sẵn khách.
- Sửa thuật ngữ trái quyết định 20/11 trong `vi.json` (KTV, CSKH, Booking, bill, admin).

## Capabilities

### New Capabilities
- `role-access-quick-fixes`: mỗi vai trò làm được việc hằng ngày mà không gặp nút hoặc mục báo lỗi quyền.

### Modified Capabilities

## Impact

- `components/{appointments/appointments-manager,common/image-upload,layout/app-shell,care/care-cards-table}.tsx`, `app/(app)/{referrals,appointments,tour}/actions.ts`, `lib/notifications.ts`, `messages/*.json`
- Migration nhỏ: policy đọc/thêm `referrers`.
