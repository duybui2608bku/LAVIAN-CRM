## ADDED Requirements

### Requirement: Số điện thoại điền sẵn
Lead form SHALL điền sẵn số WhatsApp đang chat khi hội thoại là WhatsApp riêng, không dùng số khách gõ trong tin nhắn. Hội thoại khác SHALL dùng số SMAX lưu. Khách đã có số trong CRM SHALL hiện số ở CRM. Số người dùng đã tự gõ SHALL NOT bị thay khi dữ liệu CRM về sau.

#### Scenario: Khách hỏi về số của Lavian trong chat
- **WHEN** khách nhắn WhatsApp từ số A và gõ số B trong tin nhắn
- **THEN** ô SĐT điền sẵn số A

#### Scenario: Khách Instagram gửi số
- **WHEN** khách Instagram gõ số trong tin nhắn
- **THEN** ô SĐT điền sẵn số đó

#### Scenario: Cập nhật khách đã sửa số ở CRM
- **WHEN** mở form của khách có số ở CRM khác số đang chat rồi bấm Cập nhật
- **THEN** số ở CRM giữ nguyên

#### Scenario: Chuyển sang khách khác
- **WHEN** đã gõ số cho khách trước rồi mở hội thoại của khách khác
- **THEN** ô SĐT theo khách mới
