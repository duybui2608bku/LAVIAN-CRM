## ADDED Requirements

### Requirement: Thực thu theo phương thức
Tổng các dòng cà thẻ, chuyển khoản, tiền mặt, tiền cọc SHALL bằng Thực thu của kỳ. Tiền hoàn SHALL trừ ở phương thức đã hoàn, vào ngày hoàn.

#### Scenario: Hoàn qua thẻ
- **WHEN** trong kỳ cà thẻ 10.000.000 và hoàn 4.000.000 qua thẻ
- **THEN** dòng Cà thẻ có Tiền thu 10.000.000, Hoàn 4.000.000, Thực thu 6.000.000

### Requirement: Chi phí phát sinh trong kỳ
Chi phí SHALL gồm quảng cáo, công Master, hoa hồng Sales, hoa hồng giới thiệu, và SHALL khớp báo cáo riêng của từng khoản cùng kỳ. Hoa hồng Telesales SHALL NOT được cộng.

#### Scenario: Facebook lỗi
- **WHEN** không lấy được chi tiêu Facebook
- **THEN** ô Quảng cáo và ô Sau quảng cáo, hoa hồng hiện "—", các số khác vẫn hiện

### Requirement: Quyền xem
Trang SHALL chỉ mở cho quản trị viên.

#### Scenario: Nhân viên gõ thẳng địa chỉ
- **WHEN** người không phải quản trị viên mở `/finance`
- **THEN** không vào được
