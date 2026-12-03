## Why

User: "Tối ưu mobile cho role master đi, họ chỉ dùng điện thoại thôi, làm sao nó clean và tối ưu". Master (bộ phận technician, quyền `tour.view`, `tour.edit`, `tour.upsell`) chỉ dùng điện thoại: trang Tour, drawer tour, drawer thẻ (bán thêm), Lịch sử.

## What Changes

- **Drawer tour (Master):** bỏ nút "Lưu" (Master không có trường nào để sửa — ảnh / ghi chú tự lưu), footer chỉ còn "Trả tour". Bỏ dòng "Master" khi là chính mình. Công kèm quy đổi VND. Thứ tự: thông tin → ảnh → ghi chú → thẻ liệu trình → lịch sử (việc làm tại chỗ lên trước, thẻ dài xuống cuối).
- **Drawer thẻ (Master mở từ "Thẻ · Bán thêm"):** "Thêm dịch vụ" thành nút lớn ở footer (tầm ngón cái), bỏ nút nhỏ ở tiêu đề mục.
- **Bảng dịch vụ trong thẻ (điện thoại, mọi role):** bỏ cột Upsale, người bán thêm hiện dưới tên DV → còn 3 cột.
- Các thay đổi trước trong ngày: trang Tour gọn (bỏ tiêu đề, bỏ lọc DV/trạng thái, 3 thẻ số 1 hàng, VND), ảnh 1 hàng + badge, tour Chờ nhận không bán thêm + Master lần trước, Lịch sử dạng bảng gọn, lịch khoảng ngày 1 tháng trên điện thoại.

## Impact

- `components/tour/tour-drawer.tsx`, `components/cards/card-drawer.tsx`. Không đổi DB, không đổi server.
