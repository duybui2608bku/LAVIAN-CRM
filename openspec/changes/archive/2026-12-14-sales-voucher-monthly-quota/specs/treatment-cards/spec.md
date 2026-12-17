# treatment-cards

## ADDED Requirements

### Requirement: Hạn mức voucher Sales theo tháng
Mỗi người SHALL tạo tối đa 30 voucher loại `sales` trong một tháng dương lịch (giờ Việt Nam). Trả lại mã đã phát hôm nay cho khách SHALL không tính thêm lượt. Vượt hạn mức SHALL báo lỗi và không sinh mã.

#### Scenario: Còn lượt
- **WHEN** Sales đã tạo 29 voucher trong tháng và bấm "Tặng voucher" cho khách mới
- **THEN** sinh mã thứ 30 và áp dụng vào thẻ

#### Scenario: Hết lượt
- **WHEN** Sales đã tạo 30 voucher trong tháng và bấm "Tặng voucher" cho khách chưa có mã hôm nay
- **THEN** báo "Bạn đã tạo đủ 30 voucher tháng này", không sinh mã

#### Scenario: Sang tháng mới
- **WHEN** sang ngày 1 tháng sau (giờ Việt Nam)
- **THEN** Sales tạo lại được tối đa 30 voucher
