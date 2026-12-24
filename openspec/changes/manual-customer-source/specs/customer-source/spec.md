## ADDED Requirements

### Requirement: Chọn nguồn khi tạo khách tay
Form Thêm khách và phần tạo nhanh khách ở form Thêm lịch hẹn SHALL bắt buộc chọn nguồn WhatsApp, Instagram hoặc Khác, không chọn sẵn. Khác SHALL lưu `null`.

#### Scenario: Khách nhắn qua số WhatsApp chưa nối SMAX
- **WHEN** Telesales tạo lịch cho khách mới và chọn WhatsApp
- **THEN** khách có nguồn WhatsApp ở danh sách và báo cáo

#### Scenario: Chưa chọn nguồn
- **WHEN** bấm lưu khi chưa chọn nguồn
- **THEN** ô Nguồn báo lỗi, không tạo khách

### Requirement: Sửa nguồn khách chưa gắn hội thoại
Form sửa khách SHALL cho đổi nguồn khi khách chưa có hội thoại SMAX. Khách đã có hội thoại SHALL NOT đổi nguồn bằng tay, kể cả khi gửi thẳng yêu cầu lên server.

#### Scenario: Sửa khách cũ ghi nhầm Instagram
- **WHEN** Telesales đổi nguồn khách tạo tay sang WhatsApp
- **THEN** nguồn được lưu, các ô khác giữ nguyên

#### Scenario: Khách vừa được gắn hội thoại
- **WHEN** form sửa đang mở, khách được gắn hội thoại SMAX, rồi Telesales lưu nguồn mới
- **THEN** báo lỗi nguồn theo hội thoại, không ghi gì

#### Scenario: Khách Instagram chưa có SĐT
- **WHEN** đổi nguồn sang WhatsApp mà ô SĐT trống
- **THEN** ô SĐT báo lỗi
