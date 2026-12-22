## Why

Đơn OFF nào cũng phải chờ quản lý bấm duyệt, kể cả đơn đúng quy định. Quản lý chỉ cần xem những đơn trái quy định.

## What Changes

- Đơn đạt đủ 3 điều kiện → **Đã duyệt ngay khi gửi**, quản lý nhận tin để biết:
  1. Không ai cùng nhóm đã được duyệt nghỉ trùng ngày.
  2. Báo trước ít nhất 3 ngày.
  3. Mỗi người tối đa 1 ngày Thứ 6 / 7 / Chủ nhật trong một tháng (Thứ 2 – Thứ 5 không giới hạn).
- Đơn không đạt → Chờ duyệt như cũ, ghi rõ điều kiện chưa đạt cho người gửi và người duyệt.

Không làm: chia nhóm nhỏ hơn bộ phận, đổi đơn đã có, cho nhân viên tự huỷ đơn đã duyệt.

## Capabilities

### New Capabilities

### Modified Capabilities
- `staff-leave-requests`: tạo đơn và duyệt đơn.

## Impact

- Migration `20261222100000_leave_auto_approve.sql` (cột `review_flags`, 2 hàm trigger), chạy trước khi deploy.
- Trang Nghỉ phép, Duyệt đơn nghỉ, thông báo, tài liệu hướng dẫn 3 thứ tiếng.
