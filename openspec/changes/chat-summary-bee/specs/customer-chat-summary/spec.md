## ADDED Requirements

### Requirement: Tạo tóm tắt AI trong cửa sổ Tin nhắn
Cửa sổ Tin nhắn SHALL cho tạo bản tóm tắt AI khi khách chưa có bản nào.

#### Scenario: Chưa có bản tóm tắt
- **WHEN** nhân viên mở Tin nhắn của khách có hội thoại nhưng chưa có bản tóm tắt
- **THEN** cột Tóm tắt AI có nút Tóm tắt bằng AI; bấm xong bản tóm tắt được lưu và hiện tại chỗ

#### Scenario: Khách chưa có tin nhắn
- **WHEN** hội thoại không có tin nào
- **THEN** nút bị khoá

### Requirement: Che thông tin riêng trước khi gửi AI
Hệ thống SHALL che SĐT, email, link và dãy số dài trong tin nhắn và ghi chú trước khi gửi Beeknoee.

#### Scenario: Khách nhắn SĐT
- **WHEN** hội thoại có số điện thoại
- **THEN** nội dung gửi đi thay số đó bằng "[số]"
