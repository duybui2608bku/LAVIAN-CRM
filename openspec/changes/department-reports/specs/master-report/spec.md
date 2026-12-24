## ADDED Requirements

### Requirement: Tour đã làm
Báo cáo SHALL đếm tour thật chưa xoá, có Master, ngày tour trong kỳ và không quá hôm nay. Tour dự kiến và tour chưa ai nhận SHALL NOT được đếm.

#### Scenario: Nhận trước tour tuần sau
- **WHEN** Master nhận tour ngày 30/12, xem báo cáo ngày 24/12 với kỳ cả tháng 12
- **THEN** tour đó chưa được đếm

### Requirement: Hoá đơn và công
Hoá đơn SHALL chỉ cộng ở tour thật đầu tiên của mỗi dòng dịch vụ. Công SHALL tính theo từng tour trên giá sau voucher, theo tỷ lệ của `tour-roadmap-commission`.

#### Scenario: Dịch vụ làm hai buổi
- **WHEN** dịch vụ 5.000.000 có tour Làm mới tháng 11 của Master A và tour Dặm tháng 12 của Master B, xem tháng 12
- **THEN** Hoá đơn của B là 0, Công của B là 150.000

### Requirement: Bán thêm của Master
Bán thêm SHALL cộng dịch vụ bán thêm trong kỳ do Master tự thêm vào thẻ, bỏ dịch vụ hoặc thẻ đã hoàn, huỷ.

#### Scenario: Sales bán thêm
- **WHEN** Sales thêm dịch vụ vào thẻ
- **THEN** không tính vào Báo cáo Master

### Requirement: Cảnh báo tour chưa ai nhận
Báo cáo SHALL nêu số tour trong kỳ đã qua ngày mà chưa có Master.

#### Scenario: Còn tour bỏ trống
- **WHEN** tour hôm qua chưa ai nhận
- **THEN** hiện cảnh báo kèm số tour

### Requirement: Người xem Báo cáo Master
Chỉ quản trị viên và Master Leader SHALL mở được báo cáo.

#### Scenario: Master hoặc Telesales Leader gõ thẳng địa chỉ
- **WHEN** người có `tour.view` nhưng không phải Master Leader mở `/tour/report`
- **THEN** bị chuyển về trang chủ, server action cũng từ chối
