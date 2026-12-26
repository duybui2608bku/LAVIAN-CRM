# Voucher theo thẻ, truy ra Telesales

## Why
Chủ dự án yêu cầu (26/12/2026): bảng Hoa hồng Sales để Voucher và Hoa hồng về cuối; voucher đi theo thẻ, từ thẻ truy ra Telesales. Hiện voucher chỉ thấy theo Sales.

## What Changes
- Bảng Hoa hồng Sales (trang Báo cáo và Báo cáo Sales): thứ tự cuối bảng là Đã thu, Công nợ, Voucher, Hoa hồng.
- Bảng Hiệu suất nhân viên Telesales (trang Báo cáo và Báo cáo Telesales): thêm cột Voucher ở cuối = tiền voucher đã giảm (số thẻ).
  - Thẻ chưa huỷ, tạo trong kỳ, có voucher; tính cho Telesales trên lịch hẹn của thẻ (`clinic_appointments.staff_id`), không theo người tạo mã.
  - Lịch chưa có Telesales thì không tính cho ai, như các cột khác của bảng.
  - Người xem không có quyền thẻ hoặc báo cáo (`cards.view` / `reports.view`) thì không có cột này.

## Không làm
- Không đổi cách tính voucher theo Sales, hoa hồng, giá trị thẻ. Không đổi DB.

## Lưu ý
Lúc sửa: 84 thẻ có voucher, 82 truy được Telesales, 2 thẻ có lịch chưa gán Telesales. Tổng voucher ở bảng Telesales vì vậy có thể thấp hơn bảng Sales.
