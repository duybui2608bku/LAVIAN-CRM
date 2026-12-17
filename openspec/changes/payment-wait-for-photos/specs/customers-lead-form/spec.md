## ADDED Requirements

### Requirement: Chờ ảnh chuyển khoản
Form lead và form khách SHALL NOT cho lưu khi ảnh chuyển khoản còn đang tải lên.

#### Scenario: Ảnh cọc đang tải
- **WHEN** Telesales vừa dán ảnh chuyển khoản và ảnh chưa tải xong
- **THEN** nút lưu quay vòng, không bấm được cho tới khi tải xong
