## Why

Tab Danh sách của Booking Management (`/customers/bookings`) chỉ có 4 nút nhanh Hôm nay / Ngày mai / Cần xử lý / Tất cả, không xem được lịch của một ngày hay khoảng ngày khác. Trái quy ước "có ngày thì có lọc ngày".

## What Changes (người dùng yêu cầu 2026-12-24)

- Thêm ô **khoảng ngày hẹn** (`DateRangePicker`) trên thanh lọc, sau nút Tạo lịch hẹn, trước ô tìm kiếm.
- Ô ngày luôn khớp với tab: tab Hôm nay / Ngày mai → ô hiện đúng ngày đó. Đổi hoặc xoá ngày khi đang ở 2 tab này → chuyển sang Tất cả.
- Bấm Hôm nay / Ngày mai → bỏ khoảng ngày đang chọn. Cần xử lý và Tất cả → giữ khoảng ngày, lọc kết hợp.
- Đang chọn khoảng ngày → xếp theo giờ hẹn tăng dần (như Hôm nay / Ngày mai); Tất cả không chọn ngày vẫn mới nhất trước.
- Xoá bộ lọc xoá luôn khoảng ngày.
- 4 thẻ số liệu giữ nguyên: tính trên toàn bộ lịch, không theo bộ lọc.

Không đổi DB / server: trang đã tải đủ lịch, lọc ở client.

## Impact

`components/appointments/bookings-manager.tsx`.
