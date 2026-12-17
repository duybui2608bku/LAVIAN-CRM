## ADDED Requirements

### Requirement: Lưu khoản thu có chủ ý
Hệ thống SHALL chỉ lưu khoản thu khi người dùng bấm nút Thu tiền, và SHALL NOT cho lưu khi ảnh đính kèm còn đang tải lên.

#### Scenario: Bấm Enter ở ô số tiền
- **WHEN** Sales gõ số tiền rồi bấm Enter
- **THEN** khoản thu chưa được lưu, ô ghi chú và ô ảnh vẫn mở

#### Scenario: Ảnh đang tải
- **WHEN** ảnh hoá đơn còn đang tải lên
- **THEN** nút Thu tiền quay vòng, không bấm được cho tới khi tải xong
