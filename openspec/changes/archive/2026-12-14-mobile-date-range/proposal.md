# Proposal: mobile-date-range

## Why
Trên điện thoại, popup antd `RangePicker` (2 tháng + cột mốc nhanh) rộng hơn màn hình. CSS vá trong `globals.css` (ẩn tháng thứ 2, chip mốc nhanh) vẫn bị tràn và lệch vì popup căn theo ô nhập.

## What Changes
- `DateRangePicker` (`components/common/date-picker.tsx`) trên màn < 640px hiển thị một **nút** (icon lịch + "01/12 – 07/12/2026" hoặc placeholder). Bấm nút mở **bottom sheet** (antd `Drawer` placement bottom, giống menu tài khoản mobile) gồm:
  - Lưới chip **mốc nhanh** (8 mốc như desktop): bấm là áp dụng ngay rồi đóng sheet.
  - 2 ô **ngày native** có nhãn hiển thị "Từ ngày" / "Đến ngày" (`type="date"`: lịch của hệ điều hành, không tràn).
  - Nút **Xoá** (khi cho phép xoá) + **Áp dụng**. Thiếu ngày đến thì lấy bằng ngày từ; đảo ngược thì tự đổi chỗ.
- Desktop giữ nguyên antd `RangePicker`. Bỏ CSS vá popup range ở `globals.css`.
- Thêm bản dịch `common.dateRange` cho vi / en / id.

## Impact
- Mọi trang có lọc khoảng ngày (`DateRangePicker`, `DateRangeFilter`) — API component giữ nguyên, không sửa nơi dùng.
- Không đổi DB.
