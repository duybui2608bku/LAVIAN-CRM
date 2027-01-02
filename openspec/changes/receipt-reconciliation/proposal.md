## Why

Chủ dự án đổi ý về trang Báo cáo tài chính (02/01/2027): bỏ hết sổ thu chi theo ngày (change `cash-book`, PR 402), thay bằng các ô số và bảng "Đối chiếu tiền thu" như demo.

## What Changes

- 5 ô số, không biểu đồ: Doanh số, Doanh thu, C.Nợ hiện tại, Thực thu, Chi phí Ads. Định nghĩa giữ như Báo cáo Sales.
- Bảng Đối chiếu tiền thu: Chuyển khoản, Cà thẻ, Tiền mặt, Tổng.
- Nhập tay theo ngày và phương thức: Thực nhận, Phí đã trừ, Còn chờ về. Tiền cọc tính vào Chuyển khoản.
- Gỡ sổ thu chi, tồn đầu tháng, trang `/finance/expenses`.

## Impact

- Migration `20270102200000_cash_receipts.sql`: thêm `cash_receipts` (chỉ quản trị viên), gỡ `cash_openings`, `expenses` nếu còn trống. Chạy TRƯỚC khi đưa app lên.
