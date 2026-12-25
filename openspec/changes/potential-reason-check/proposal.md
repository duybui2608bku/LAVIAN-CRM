## Why

Quản lý khách hàng có 263 khách Tiềm năng / Cân nhắc chưa đặt lịch (25/12/2026), 243 khách chưa ghi tình trạng và chỉ 8 khách có ghi chú. Sếp muốn biết vì sao họ chưa đặt mà không phải mở từng hội thoại.

## What Changes

- Tab mới **Lý do chưa đặt lịch** trong Quản lý khách hàng (`/customers/potential/analysis`), chỉ Telesales Leader và quản trị viên (quyền `telesales.view`, như Kiểm tra booking).
- Bấm nút, AI đọc tin nhắn SMAX gần nhất của từng khách và xếp vào một lý do, kèm giải thích và tin nhắn làm bằng chứng.
- Lý do gom thành 4 nhóm theo việc cần làm: Cần đặt lịch ngay / Do Lavian / Do khách / Chưa rõ.
- Bảng đếm theo lý do và theo Telesales. Lọc theo khoảng ngày, Telesales, tên / SĐT.

Không làm: tự đổi tình trạng khách, tự nhắn khách, tự chạy hằng ngày, cho Telesales xem kết quả.

## Capabilities

### New Capabilities
- `potential-reason-check`: AI tìm lý do khách tiềm năng chưa đặt lịch.

### Modified Capabilities

## Impact

- Migration `20261225150000_potential_checks.sql` (bảng mới), chạy trước khi đưa bản app lên.
- Dùng chung phần đọc SMAX, che số và gọi AI của `booking-check`. Trả phí Beeknoee theo token.
