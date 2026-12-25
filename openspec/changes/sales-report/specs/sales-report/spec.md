## ADDED Requirements

### Requirement: Gán thẻ cho Sales
Doanh số, công nợ và hoa hồng của thẻ SHALL tính cho Sales trên lịch bán thẻ; thẻ không có lịch hoặc lịch không có Sales SHALL tính cho người tạo thẻ.

#### Scenario: Quản trị viên tạo thẻ hộ
- **WHEN** quản trị viên tạo thẻ từ lịch có Sales A
- **THEN** giá trị thẻ và hoa hồng 0,5% tính cho Sales A

#### Scenario: Thẻ không có lịch
- **WHEN** Sales B tạo thẻ không gắn lịch hẹn
- **THEN** thẻ tính cho Sales B

### Requirement: Số liệu của kỳ
Báo cáo SHALL tính Giá trị và Số thẻ theo thẻ chưa huỷ tạo trong kỳ, Đã thu theo ngày thu tiền, Bán thêm theo ngày bán thêm, Tỉ lệ chốt bằng Số thẻ chia Khách đã đến. Dữ liệu nhập từ sheet SHALL NOT được tính.

#### Scenario: Thẻ tháng trước trả nốt tháng này
- **WHEN** thẻ tạo tháng 11 có khoản thu 1.000.000 trong tháng 12, xem tháng 12
- **THEN** Đã thu tăng 1.000.000, Giá trị và Số thẻ không đổi

### Requirement: Công nợ
Công nợ SHALL là số dư hiện tại của mọi thẻ chưa huỷ, không phụ thuộc khoảng ngày. Báo cáo SHALL chỉ hiện số liệu tổng hợp, không liệt kê khách hay thẻ.

#### Scenario: Đổi khoảng ngày
- **WHEN** đổi khoảng ngày từ tháng này sang hôm nay
- **THEN** Công nợ giữ nguyên

### Requirement: Cảnh báo lịch chưa cập nhật
Báo cáo SHALL nêu số lịch trong kỳ đã qua ngày mà còn Chưa đến.

#### Scenario: Còn lịch chưa cập nhật
- **WHEN** kỳ có lịch hôm qua vẫn Chưa đến
- **THEN** hiện cảnh báo kèm số lịch

### Requirement: Người xem
Quản trị viên và Sales Leader SHALL xem cả team; Sales SHALL chỉ nhận số của mình; người khác SHALL NOT mở được báo cáo.

#### Scenario: Sales gọi báo cáo
- **WHEN** Sales A mở Báo cáo Sales
- **THEN** server chỉ trả thẻ và khách của Sales A
