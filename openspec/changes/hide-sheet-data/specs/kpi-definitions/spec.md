## ADDED Requirements

### Requirement: Báo cáo khi tắt sheet
Khi `SHEET_ENABLED` là false, Báo cáo và Báo cáo Telesales SHALL chỉ tính nguồn CRM, không có ô chọn nguồn và không nhắc số liệu sheet bị ẩn.

#### Scenario: Mở báo cáo
- **WHEN** mở Báo cáo trong kỳ có dữ liệu sheet
- **THEN** số liệu chỉ gồm CRM, không có thông báo dữ liệu bị ẩn
