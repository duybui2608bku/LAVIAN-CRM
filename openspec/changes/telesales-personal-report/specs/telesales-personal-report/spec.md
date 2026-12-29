# telesales-personal-report

## ADDED Requirements

### Requirement: Phạm vi xem
Server SHALL chỉ trả số liệu của chính người gọi cho Telesales, bất kể id gửi lên. Người có quyền `telesales.view` SHALL chọn được từng Telesales hoặc cả đội. Bộ phận khác SHALL NOT mở được trang.

#### Scenario: Telesales gửi id người khác
- **WHEN** Telesales gọi thẳng server với id của đồng nghiệp
- **THEN** nhận số của chính mình

#### Scenario: Quản trị viên bấm tên ở bảng nhân viên
- **WHEN** quản trị viên bấm tên một Telesales ở Báo cáo Telesales
- **THEN** mở trang này đúng người đó và đúng khoảng ngày đang xem

### Requirement: Kết quả lịch hẹn
Mỗi lịch có ngày hẹn trong kỳ SHALL thuộc đúng 1 loại: Khách đến, Đổi lịch, Khách huỷ, Quá giờ chưa đến, Chưa tới giờ. Tỉ lệ đến SHALL bằng Khách đến chia tổng lịch hẹn, gồm cả lịch Chưa tới giờ.

#### Scenario: Kỳ đang diễn ra
- **WHEN** kỳ có 10 lịch: 5 đã đến, 1 huỷ, 2 quá giờ, 2 chưa tới giờ
- **THEN** Tỉ lệ đến là 5/10

### Requirement: Tin nhắn và Khách tiềm năng
Tin nhắn SHALL đếm khách mới SMAX của kỳ, mỗi khách 1 lần. Khách tiềm năng SHALL đếm trong số đó khách có tag Tiềm năng hoặc đã Booking, và SHALL NOT gồm Booking của khách cũ.

#### Scenario: Tỉ lệ thành tiềm năng
- **WHEN** 187 khách mới, 62 có tag Tiềm năng, 38 đã Booking
- **THEN** Khách tiềm năng là 100, bằng 100/187 tin nhắn

### Requirement: Báo cáo lịch hẹn theo kênh
Bảng SHALL chia lịch hẹn trong kỳ theo nguồn khách (WhatsApp, Instagram, Khác). Tỉ lệ huỷ, đổi, đến SHALL chia lịch hẹn; tỉ lệ mua SHALL chia khách đến. Dòng Tổng SHALL bằng các ô số đầu trang.

### Requirement: Khách mua
Khách mua SHALL đếm lịch đã đến trong kỳ có thẻ chưa huỷ, chưa hoàn hết tiền, và SHALL NOT trả số tiền.

#### Scenario: Thẻ hoàn hết tiền
- **WHEN** lịch đã đến có thẻ đã hoàn hết
- **THEN** tính Khách đến, không tính Khách mua

### Requirement: Việc cần làm
Trang SHALL liệt kê theo thời điểm hiện tại, không theo khoảng ngày: lịch quá giờ hẹn còn Chưa đến; lịch từ giờ tới hết ngày mai chưa xác nhận; khách tiềm năng quá hạn liên hệ lại. Bấm tên khách SHALL mở hồ sơ khách.

#### Scenario: Không còn việc
- **WHEN** một nhóm không có dòng nào
- **THEN** nhóm hiện số 0 và bảng báo đã xong

### Requirement: SMAX lỗi hoặc chậm
Số khách từ SMAX SHALL tải riêng; lỗi thì chỉ phần đó hiện gạch ngang, phần còn lại vẫn dùng được.

#### Scenario: Tên không có tag trên SMAX
- **WHEN** tài khoản không ghép được tag nhân viên
- **THEN** ô Tin nhắn, Khách tiềm năng và bảng kênh báo lý do, các số khác vẫn hiện

### Requirement: Năng suất làm việc
Thời gian phản hồi SHALL là trung vị từ lúc khách mới nhắn tới câu trả lời đầu tiên. Booking ảo SHALL đếm Booking tạo trong kỳ thuộc nhóm ảo của trang Kiểm tra booking, tỉ lệ chia số lịch đã kiểm tra. Server SHALL chỉ trả số đếm cho Telesales, không trả kết quả từng lịch.

#### Scenario: Khách nhắn ban đêm
- **WHEN** 3 khách được trả lời sau 10 giây, 30 giây và 10 giờ
- **THEN** Thời gian phản hồi là 30 giây
