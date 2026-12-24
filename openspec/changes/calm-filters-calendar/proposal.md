# Proposal: calm-filters-calendar

## Why

Chủ dự án chê trang Góp ý và Lịch nghỉ xấu, "cái to cái nhỏ", nhìn như AI làm: tab trạng thái nền tím đặc tranh với nút
chính, các ô lọc rộng hẹp khác nhau, thanh nghỉ có vạch màu dày bên trái kèm ảnh 16px, vòng tròn ngày to hơn chữ quanh nó.

## What Changes

- **Một quy ước cho mọi trang danh sách** (chủ dự án yêu cầu 22/12/2026: "toàn bộ chung 1 pattern"):
  1. Đổi trang / màn con: `Tabs` gạch chân.
  2. Lọc nhanh (trạng thái, Hôm nay / Ngày mai…): `FilterTabs`, 1 hàng ngay trên hàng lọc, kèm số dòng nếu có.
  3. Hàng lọc `PageToolbar`: nút chính → khoảng ngày → tìm kiếm → ô chọn → Xoá bộ lọc. Bề rộng do `.page-toolbar` lo.
  4. Tím đặc chỉ dành cho nút chính. `Segmented` toàn app đổi sang rãnh xám, mục chọn nền nổi chữ tím (thay quyết định nền tím cũ).
- Áp dụng: Kiểm tra booking, Quản lý đặt lịch, Lịch hẹn, Khách tiềm năng, Khách hàng, Chăm sóc, Thẻ, Tour, Hồ sơ 360°, Tài liệu,
  Báo cáo SMAX, Bán thêm, Voucher, Người dùng, Góp ý, Nghỉ phép.
- Tab ở Quản lý đặt lịch hết bị màu xanh của link.
- Thanh nghỉ trên lịch: bỏ vạch trái và ảnh, còn nền nhạt + chấm màu loại nghỉ (giống chú thích) + tên. Chờ duyệt vẫn viền đứt.
  **24/12/2026, chủ dự án yêu cầu có ảnh lại:** ảnh 18px + tên, chấm màu loại nghỉ dời sang cuối thanh; vạch trái vẫn bỏ.
- Vòng tròn ngày nhỏ lại, thanh nghỉ sát số ngày hơn.
- Điện thoại (cả Đơn nghỉ phép): hàng lọc 2 cột thay vì mỗi ô 1 hàng; Góp ý và đơn nghỉ có thẻ riêng (`DataTable.mobileCard`),
  nút Duyệt / Từ chối / Huỷ chia đều ở đáy thẻ (trước đây nút chữ đặt ở góc phải, đè lên nội dung).

## Non-goals

- Không đổi nút chọn trong form (`Radio.Group`), không đổi DB, quyền, nội dung chữ.
