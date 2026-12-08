## Why

- Nhân viên xin nghỉ đang báo miệng / nhắn tin, không có nơi lưu → quản lý khó nắm ai nghỉ ngày nào, dễ xếp lịch hẹn/tour trùng người nghỉ.

## What Changes

- **Đơn nghỉ phép** (`/leave` — mọi user đang hoạt động): tạo đơn (loại nghỉ, từ ngày → đến ngày, cả ngày / sáng / chiều khi nghỉ 1 ngày, lý do), xem đơn của mình + trạng thái + ghi chú duyệt, **huỷ** đơn còn Chờ duyệt. Có lọc khoảng ngày; tổng số ngày đã được duyệt trong năm.
- **Duyệt đơn** (`/leave/approvals` — admin): mặc định tab Chờ duyệt (đơn chờ luôn hiện, không phụ thuộc khoảng ngày); Duyệt / Từ chối kèm ghi chú; huỷ đơn đã duyệt.
- **Lịch nghỉ** (`/leave/calendar` — mọi user): lịch tháng, mỗi đơn đã duyệt là 1 thanh nối liền các ngày (màu theo loại nghỉ, avatar + tên), panel bên phải liệt kê ai nghỉ ngày đang chọn; lọc bộ phận / nhân viên. Admin thấy thêm đơn chờ duyệt (thanh viền đứt).
- **Thông báo:** đơn mới → admin; duyệt / từ chối / huỷ đơn đã duyệt → người xin.
- Chặn đơn trùng ngày với đơn còn hiệu lực của chính mình (sáng + chiều cùng 1 ngày thì được).

## Non-goals

- Không quản lý quỹ phép năm / số ngày phép còn lại, không trừ lương, không loại trừ ngày lễ / Chủ nhật khi đếm ngày.
- Chỉ admin duyệt (chưa có Leader duyệt theo bộ phận).
- Không sửa đơn — huỷ rồi tạo lại.

## Impact

- `supabase/migrations/20261208100000_leave_requests.sql` (bảng, trigger kiểm/ép giá trị, RLS, thông báo)
- `types/leave.ts`, `lib/leave.ts` (+ test), `app/(app)/leave/**`, `components/leave/**`
- `components/layout/app-shell.tsx`, `components/layout/notification-bell.tsx`, `lib/notifications.ts`, `messages/{vi,en,id}.json`
