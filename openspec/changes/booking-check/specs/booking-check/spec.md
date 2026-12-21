## ADDED Requirements

### Requirement: Quyền kiểm tra booking
Hệ thống SHALL chỉ cho người có quyền `telesales.view` xem trang, chạy kiểm tra và kết luận; RLS SHALL áp cùng khoá quyền.

#### Scenario: Telesales mở trang
- **WHEN** Telesales mở Quản lý đặt lịch, hoặc gõ thẳng `/customers/bookings/check`
- **THEN** không thấy tab Kiểm tra booking; gõ thẳng thì bị đưa về trang chủ và không đọc được bảng `booking_checks`

### Requirement: Lọc theo ngày hẹn
Trang SHALL lọc booking theo ngày khách hẹn đến (UTC+7), kể cả ngày sắp tới, sắp theo giờ hẹn.

#### Scenario: Kiểm tra trước cho ngày mai
- **WHEN** ngày 21/12 leader chọn ngày 22/12
- **THEN** thấy mọi lịch hẹn ngày 22/12, dù được tạo từ hôm nào

### Requirement: Xếp loại theo tin nhắn
Hệ thống SHALL đọc tin nhắn quanh lúc tạo lịch và xếp lịch vào một loại: khách đã đồng ý, chưa rõ, chưa đồng ý, không có tin của khách; kèm lý do và tin nhắn làm bằng chứng.

#### Scenario: Khách hẹn trả lời sau
- **WHEN** Lavian hỏi giờ hẹn, khách trả lời "nanti saya kabari"
- **THEN** xếp "Chưa đồng ý" và trích đúng tin đó

#### Scenario: Khách chưa từng nhắn
- **WHEN** lịch không có hội thoại SMAX hoặc hội thoại chỉ có tin của Lavian
- **THEN** xếp "Không có tin của khách", không gọi AI

#### Scenario: Khách đã đến
- **WHEN** lịch có trạng thái đã đến
- **THEN** hiện "Đã đến" và không cần kiểm tra

#### Scenario: Không đọc tới lúc đặt lịch
- **WHEN** hội thoại quá dài, tin cũ nhất đọc được vẫn sau lúc tạo lịch
- **THEN** không xếp "Chưa đồng ý"

### Requirement: Leader kết luận
Leader SHALL đánh dấu booking Thật hoặc Ảo, đổi lại được; kiểm tra lại bằng AI SHALL NOT xoá kết luận. Kết luận SHALL NOT đổi trạng thái lịch hay KPI.

#### Scenario: Kiểm tra lại
- **WHEN** leader đã đánh dấu Ảo rồi bấm kiểm tra lại
- **THEN** kết quả AI được cập nhật, dấu Ảo vẫn giữ

### Requirement: Che thông tin trước khi gửi AI
Hệ thống SHALL che SĐT, email, link và dãy số từ 9 chữ số, và SHALL NOT gửi tên hay SĐT trong hồ sơ khách.

#### Scenario: Khách gửi SĐT trong chat
- **WHEN** tin nhắn có "0812-3456-7890"
- **THEN** AI chỉ nhận "[số]"
