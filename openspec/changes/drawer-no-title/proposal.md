# Proposal: drawer-no-title

## Why

Sếp muốn bỏ dòng tiêu đề kiểu nhãn thao tác ở drawer ("Sửa khách hàng", "Thêm lịch hẹn", "Ghi chú · tên"…) — thừa chữ, chiếm 1 hàng.

## What Changes

- Bỏ `title` ở 11 drawer nhãn thao tác: khách hàng (tạo/sửa), thêm lịch hẹn, dịch vụ, người dùng (sửa/tạo), người giới thiệu,
  bán thẻ, thêm DV vào thẻ, ghi chú khách, ghi chú lịch hẹn/Sales, lịch sử lịch hẹn.
- Drawer sửa khách hàng (khoá giai đoạn): bỏ chữ "Sửa khách hàng", **giữ** tên · SĐT · tag giai đoạn.
- **Giữ nút X** (điện thoại ẩn nút Huỷ; drawer chỉ xem không có footer).
- `FormDrawer.title` thành tuỳ chọn; `NotesDrawer` / `CardItemsDrawer` bỏ prop `title`. Xoá key i18n không còn dùng.

## Non-goals

- Giữ tiêu đề mang thông tin: drawer lịch hẹn, đặt lịch, thẻ liệu trình, tour (tên khách / mã thẻ + trạng thái).
- Không đổi DB, server action.

## Impact

- `components/common/{form-drawer,notes}.tsx`, `components/cards/{card-items-drawer,card-drawer}.tsx`
- `components/customers/{customers-manager,appointment-history-drawer}.tsx`, `components/appointments/appointments-manager.tsx`
- `components/{services/services-manager,users/users-manager,referrals/referrals-view}.tsx`
- `messages/{vi,en}.json`
