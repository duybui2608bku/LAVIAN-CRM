## ADDED Requirements

### Requirement: Lọc khách tiềm năng theo ngày
Trang Quản lý khách hàng SHALL lọc được theo khoảng ngày của Liên hệ lại hoặc Ngày tạo, ngày tính theo giờ Việt Nam (UTC+7). Khoảng ngày SHALL kết hợp với tab và các bộ lọc khác.

#### Scenario: Lọc theo Liên hệ lại
- **WHEN** chọn Liên hệ lại và một khoảng ngày
- **THEN** chỉ hiện khách có ngày liên hệ lại trong khoảng, khách chưa đặt ngày thì không hiện

#### Scenario: Chưa chọn ngày
- **WHEN** khoảng ngày để trống
- **THEN** hiện cả khách chưa đặt ngày liên hệ lại
