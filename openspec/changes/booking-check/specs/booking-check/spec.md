## ADDED Requirements

### Requirement: Quyền kiểm tra booking
Hệ thống SHALL chỉ cho người có quyền `telesales.view` xem trang, chạy kiểm tra và kết luận; RLS SHALL áp cùng khoá quyền.

#### Scenario: Telesales mở trang
- **WHEN** Telesales mở Quản lý đặt lịch, hoặc gõ thẳng `/customers/bookings/check`
- **THEN** không thấy tab Kiểm tra booking; gõ thẳng thì bị đưa về trang chủ và không đọc được bảng `booking_checks`

### Requirement: Hai cách lọc ngày
Trang SHALL cho chọn lọc theo ngày khách hẹn đến (mặc định, kể cả ngày sắp tới, giờ hẹn tăng dần) hoặc theo ngày tạo booking (mới tạo trước), giờ UTC+7. Cột ngày đang lọc đứng đầu bảng.

#### Scenario: Lịch hẹn ngày mai có ổn không
- **WHEN** ngày 21/12 leader chọn "Khách hẹn đến" và ngày 22/12
- **THEN** thấy mọi lịch hẹn ngày 22/12, dù được tạo từ hôm nào

#### Scenario: Hôm nay có booking ảo không
- **WHEN** leader chọn "Booking tạo" và ngày hôm nay
- **THEN** thấy mọi booking tạo hôm nay, dù hẹn ngày nào

### Requirement: Trạng thái theo tin nhắn
Hệ thống SHALL đọc tin nhắn quanh lúc tạo lịch và xếp mỗi lịch vào đúng một trạng thái kèm nguyên nhân, lý do và tin nhắn làm bằng chứng:
- **Ảo**: khách chưa chốt ngày nào.
- **Cần hỏi lại**: khách chốt ngày khác; đã huỷ hoặc xin dời; có thể chốt ngoài tin nhắn; chưa nhắn tin nào.
- **Ổn**: khách đã chốt lịch; đã đến.
- **Chưa kiểm tra**: chưa chạy, hoặc lịch đổi giờ sau lần kiểm tra trước.

#### Scenario: Khách chưa chốt ngày
- **WHEN** khách nói "minggu depan aja, belum tau harinya" mà Telesales vẫn tạo lịch ngày 22
- **THEN** trạng thái Ảo, nguyên nhân "Khách chưa chốt ngày", trích đúng tin đó

#### Scenario: Khách chốt ngày khác
- **WHEN** khách chốt ngày 27 mà lịch ghi ngày 22
- **THEN** trạng thái Cần hỏi lại, nguyên nhân "Khách chốt ngày khác"

#### Scenario: Khách chưa từng nhắn
- **WHEN** lịch không có hội thoại SMAX hoặc hội thoại chỉ có tin của Lavian
- **THEN** trạng thái Cần hỏi lại, không gọi AI

#### Scenario: Không đọc tới lúc đặt lịch
- **WHEN** hội thoại quá dài, tin cũ nhất đọc được vẫn sau lúc tạo lịch
- **THEN** không xếp "Khách chưa chốt ngày"

### Requirement: Gộp mọi kênh của một khách
Hệ thống SHALL đọc hội thoại đang gắn với khách cùng mọi hội thoại WhatsApp và Instagram khác có cùng SĐT, ghép theo thời gian rồi mới xếp loại. Tin ở kênh khác cũ hơn 30 ngày trước lúc tạo lịch SHALL NOT được tính. Tin làm bằng chứng SHALL ghi rõ kênh khi khách nhắn từ 2 kênh trở lên. Đọc lỗi một kênh thì SHALL báo lỗi, không kết luận.

#### Scenario: Khách hỏi ở IG, chốt lịch ở WA
- **WHEN** khách gắn với hội thoại IG nhưng chốt ngày hẹn ở số WA của Lavian
- **THEN** trạng thái Ổn, bằng chứng là tin WA có ghi số WA

#### Scenario: Khách chưa gắn hội thoại
- **WHEN** khách không có link SMAX nhưng SĐT của khách có nhắn vào một số WA của Lavian
- **THEN** hệ thống đọc hội thoại đó thay vì báo chưa nhắn tin

### Requirement: So ngày khách chốt với ngày hẹn
AI SHALL trả ngày cuối cùng khách chốt; hệ thống SHALL tự so với ngày hẹn (UTC+7), chỉ so ngày, không so giờ hay dịch vụ.

#### Scenario: AI không nhất quán
- **WHEN** lần đầu AI nói khách chưa chốt ngày, lần hỏi lại nói khách đã chốt
- **THEN** không xếp Ảo

#### Scenario: Khách dời sang đúng ngày hẹn
- **WHEN** khách chốt ngày 22, xin dời sang ngày 24 và lịch ghi ngày 24
- **THEN** trạng thái Ổn

### Requirement: Mở hồ sơ khách 360° từ tên khách
Tên khách ở bảng và ở ngăn chi tiết SHALL bấm được để mở hồ sơ khách 360°; nút Trước / Tiếp SHALL đi theo danh sách đang lọc.

#### Scenario: Bấm tên khách
- **WHEN** leader bấm tên khách trong tab Kiểm tra booking
- **THEN** hồ sơ 360° của khách mở ra, bộ lọc và bảng phía sau giữ nguyên

### Requirement: Leader kết luận
Leader SHALL đánh dấu booking Thật hoặc Ảo, đổi lại được; trạng thái và số đếm SHALL theo kết luận của leader khi có; kiểm tra lại bằng AI SHALL NOT xoá kết luận. Kết luận SHALL NOT đổi trạng thái lịch hay KPI.

#### Scenario: Kiểm tra lại
- **WHEN** leader đã đánh dấu Ảo rồi bấm kiểm tra lại
- **THEN** kết quả AI được cập nhật, dấu Ảo vẫn giữ

### Requirement: Che thông tin trước khi gửi AI
Hệ thống SHALL che SĐT, email, link và dãy số từ 9 chữ số, và SHALL NOT gửi tên hay SĐT trong hồ sơ khách.

#### Scenario: Khách gửi SĐT trong chat
- **WHEN** tin nhắn có "0812-3456-7890"
- **THEN** AI chỉ nhận "[số]"
