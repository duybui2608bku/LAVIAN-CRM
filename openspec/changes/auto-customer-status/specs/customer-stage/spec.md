## ADDED Requirements

### Requirement: Status tự nâng theo dữ liệu thật
DB SHALL giữ Status khách không thấp hơn mức dữ liệu CRM chứng minh: có thẻ chưa huỷ là Đã mua; có lịch đã đến là ít nhất Đã đến; có tiền cọc lớn hơn 0 là ít nhất Đã đặt cọc; có lịch Chưa đến hoặc Đổi lịch từ hôm nay trở đi là ít nhất Đã đặt lịch.

#### Scenario: Tạo lịch cho khách có sẵn
- **WHEN** tạo lịch ngày mai cho khách đang Cân nhắc
- **THEN** Status thành Đã đặt lịch, ngày liên hệ lại bị xoá, ngày chuyển đổi được ghi

#### Scenario: Nhập tiền cọc
- **WHEN** nhập tiền cọc cho khách Đã đặt lịch
- **THEN** Status thành Đã đặt cọc

#### Scenario: Lưu lại form cũ
- **WHEN** khách đã có thẻ và Telesales lưu form còn ghi Đã đặt lịch
- **THEN** các ô khác được lưu, Status vẫn Đã mua

#### Scenario: Khách lỡ hẹn
- **WHEN** lịch duy nhất đã qua ngày, chưa đến, và Telesales chọn Cân nhắc
- **THEN** Status thành Cân nhắc

### Requirement: Đã đến và Đã mua chỉ do hệ thống đặt
Form SHALL NOT cho chọn Đã đến hoặc Đã mua, trừ khi khách đang ở mức đó. DB SHALL giữ Status cũ nếu nhận hai giá trị này mà không có lịch đã đến hoặc thẻ.

#### Scenario: Gửi Đã mua cho khách không có thẻ
- **WHEN** một yêu cầu đặt Đã mua cho khách Tiềm năng không có thẻ
- **THEN** Status vẫn Tiềm năng

### Requirement: Huỷ thẻ không đổi Status
Huỷ hoặc hoàn thẻ SHALL NOT tự đổi Status khách.

#### Scenario: Huỷ thẻ duy nhất
- **WHEN** huỷ thẻ duy nhất của khách Đã mua
- **THEN** Status vẫn Đã mua

### Requirement: Gỡ lịch đã đến duy nhất
Khi lịch đã đến duy nhất bị gỡ, khách đang Đã đến SHALL về Đã đặt cọc nếu có tiền cọc, không thì Đã đặt lịch.

#### Scenario: Sales bấm nhầm Đã đến
- **WHEN** Sales đổi lịch duy nhất về Chưa đến và khách có cọc
- **THEN** Status thành Đã đặt cọc

### Requirement: Vừa chọn Đã đặt cọc phải có số tiền
Lead-form SHALL bắt buộc số tiền lớn hơn 0 khi khách vừa chuyển sang Đã đặt cọc.

#### Scenario: Quên nhập số tiền
- **WHEN** chọn Đã đặt cọc và để trống tiền cọc
- **THEN** form báo lỗi ở ô Tiền cọc, không lưu

### Requirement: Bán thẻ và xác nhận tour cập nhật lịch
Bán thẻ CRM SHALL chuyển lịch hôm đó của khách từ Chưa đến hoặc Đổi lịch sang Đã đến. Xác nhận tour SHALL chuyển lịch cùng ngày của khách sang Đã thực hiện, lịch chưa có Master thì lấy Master của tour. Lịch đã Huỷ SHALL giữ nguyên. Khách có nhiều lịch cùng ngày thì chỉ 1 lịch được cập nhật.

#### Scenario: Bán thẻ khi Sales quên bấm Đã đến
- **WHEN** bán thẻ cho khách có lịch hôm nay còn Chưa đến
- **THEN** lịch thành Đã đến, người phụ trách nhận thông báo khách đến như khi Sales bấm tay

#### Scenario: Khách có 2 lịch cùng ngày, một lịch đã đến
- **WHEN** bán thẻ cho khách này
- **THEN** lịch còn lại vẫn Chưa đến

#### Scenario: Xác nhận tour
- **WHEN** quản trị viên xác nhận tour ngày 11/12 của khách có lịch ngày 11/12
- **THEN** lịch đó thành Đã thực hiện
