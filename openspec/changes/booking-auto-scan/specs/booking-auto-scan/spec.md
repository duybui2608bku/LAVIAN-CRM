## ADDED Requirements

### Requirement: Tự quét khi có Booking
Khi tạo lịch hẹn thành công, hệ thống SHALL chạy nền AI đọc hội thoại của khách, lưu bản tóm tắt và điền Chân dung nhanh. Nội dung người nhập SHALL được giữ nguyên.

#### Scenario: Khách có sẵn được thêm Booking trong CRM
- **WHEN** nhân viên thêm lịch hẹn cho khách đã nhắn tin
- **THEN** lịch được tạo ngay, sau đó hồ sơ có bản tóm tắt và Chân dung nhanh

#### Scenario: AI hoặc SMAX lỗi
- **WHEN** không đọc được tin hoặc AI không trả lời
- **THEN** lịch hẹn vẫn được tạo, lỗi chỉ ghi vào log

### Requirement: Đọc mọi kênh WhatsApp, Instagram
Hệ thống SHALL đọc hội thoại đang gắn và các hội thoại khác có cùng SĐT, 30 tin gần nhất mỗi kênh. Đọc lỗi SHALL dùng hội thoại đang gắn, rồi tới bản chụp tin lúc gửi form.

#### Scenario: Khách tạo tay, chưa gắn hội thoại
- **WHEN** khách chỉ có SĐT và SĐT đó đã nhắn WhatsApp cho Lavian
- **THEN** AI đọc hội thoại WhatsApp đó

### Requirement: Không gọi AI thừa
Hệ thống SHALL NOT tự gọi AI khi khách chưa nhắn tin nào hoặc không có tin mới hơn bản tóm tắt đã lưu.

#### Scenario: Thêm lịch thứ hai, không có tin mới
- **WHEN** khách đã có bản tóm tắt và chưa nhắn gì thêm
- **THEN** bản tóm tắt cũ được giữ, không gọi AI
