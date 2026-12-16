## ADDED Requirements

### Requirement: Ẩn thẻ sheet khi tắt sheet
Khi `SHEET_ENABLED` là false, thẻ có `sheet_ref` SHALL NOT hiện ở danh sách thẻ, hồ sơ khách và cảnh báo lúc bán thẻ. Thẻ đã bấm dùng tiếp là thẻ CRM nên vẫn hiện.

#### Scenario: Bán thẻ cho khách có thẻ sheet
- **WHEN** mở drawer bán thẻ cho khách có thẻ sheet trong 60 ngày
- **THEN** không có cảnh báo thẻ cũ, bán được như thường
