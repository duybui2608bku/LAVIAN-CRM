## ADDED Requirements

### Requirement: Tạm tắt dữ liệu sheet cũ
Khi `SHEET_ENABLED` là false, khách, lịch hẹn, thẻ, buổi làm và ghi chú nhập từ Google Sheet cũ SHALL NOT hiện ở bất kỳ màn hình nào, và số điện thoại của khách chỉ có trên sheet SHALL được coi là chưa dùng.

#### Scenario: Nhập khách có số trên sheet
- **WHEN** nhập khách mới với số chỉ có ở khách sheet
- **THEN** lưu được như khách mới

#### Scenario: Nhập lại lịch trùng giờ với lịch sheet
- **WHEN** tạo lịch cùng khách, cùng giờ với một lịch sheet đang ẩn
- **THEN** lưu được, không báo trùng lịch

#### Scenario: Trùng số với khách CRM
- **WHEN** nhập số đã có ở khách CRM
- **THEN** vẫn bị chặn, báo số đã có

#### Scenario: Khách sheet đã có lịch trên CRM
- **WHEN** khách nhập từ sheet từng được đặt lịch hoặc bán thẻ trên CRM
- **THEN** khách vẫn hiện như khách CRM
