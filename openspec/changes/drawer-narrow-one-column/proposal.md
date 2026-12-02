# Proposal: drawer-narrow-one-column

## Why

Sếp đổi ý: drawer form phải gọn — **mỗi field 1 hàng** (bỏ chia 2–3 cột), rộng khoảng **2/10 màn hình**, các ô cao thấp đều nhau
(ô Địa chỉ chi tiết đang cao hơn hàng select Khu vực bên cạnh).

## What Changes

- `FormDrawer` mặc định rộng `max(360px, 20vw)` (`DRAWER_NARROW` ở `app-drawer.tsx`) — tối thiểu 360px cho màn nhỏ, điện thoại vẫn full.
- Drawer khách hàng: bỏ logic tự chia 1/2/3 cột theo chiều cao màn hình → 1 cột, rộng mặc định.
- Drawer thêm lịch hẹn, dịch vụ: bỏ hàng 2 cột. Dịch vụ xếp lại: Nhóm → Tên → Giá → Thứ tự.
- Drawer ghi chú (`NotesDrawer`) dùng cùng độ rộng.
- Ô Địa chỉ chi tiết: textarea bắt đầu 1 dòng (cao bằng input), tự giãn khi gõ.
- Drawer lịch hẹn + tour (giữ rộng cũ vì có bảng thẻ): field cũng 1 cột (bỏ hàng 2–3 cột).

## Non-goals

- Drawer có bảng / giỏ hàng giữ **độ rộng** cũ: lịch hẹn (560, có thẻ liệu trình), thẻ (600), bán thẻ (760), tour (520),
  người giới thiệu (480, 3 ô số tiền), lịch sử lịch hẹn (560).
- Không đổi DB, server action.

## Impact

- `components/common/{app-drawer,form-drawer,notes}.tsx`
- `components/customers/customers-manager.tsx`, `components/appointments/appointments-manager.tsx`
- `components/services/services-manager.tsx`, `components/referrals/referrals-view.tsx`
- `components/appointments/appointment-drawer.tsx`, `components/tour/tour-drawer.tsx`
