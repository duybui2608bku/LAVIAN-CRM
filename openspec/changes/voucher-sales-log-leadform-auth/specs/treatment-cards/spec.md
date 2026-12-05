# treatment-cards

## ADDED Requirements

### Requirement: Sales tạo voucher khi bán thẻ
Người có `cards.edit` SHALL tạo được voucher 500.000 cho khách ngay trong drawer bán thẻ mới; mã tạo xong SHALL tự áp dụng vào thẻ đang bán. Khách đã có mã phát hôm nay chưa dùng SHALL dùng lại mã đó (không sinh mã mới).

#### Scenario: Sales tặng voucher
- **WHEN** Sales bấm "Tạo voucher 500.000" cho khách chưa dùng voucher
- **THEN** sinh mã loại `sales`, thẻ hiện dòng Voucher − 500.000

#### Scenario: Khách đã dùng voucher
- **WHEN** khách đã có thẻ chưa huỷ dùng voucher
- **THEN** báo lỗi "đã dùng", không sinh mã

### Requirement: 1 voucher mỗi thẻ, 1 lần mỗi khách
Thẻ SHALL áp dụng tối đa 1 voucher. Khách đã có thẻ chưa huỷ dùng voucher SHALL không áp dụng thêm voucher nào (kể cả mã khác của mình).

#### Scenario: Có voucher đến trong ngày
- **WHEN** thẻ đã áp dụng voucher 500.000
- **THEN** không nhập thêm được voucher tiền xe 300.000

### Requirement: Log voucher cho admin
Admin SHALL xem trang `/vouchers` liệt kê mọi voucher: mã, khách, loại, người tạo, lúc tạo, giá trị hiện tại, thẻ đã dùng + người bán + lúc dùng, trạng thái (chưa dùng / đã dùng / thẻ đã huỷ). Trang SHALL có lọc khoảng ngày (tạo hoặc dùng trong khoảng). Người không phải admin SHALL không vào được.

#### Scenario: Xem voucher đã dùng
- **WHEN** admin chọn khoảng ngày có thẻ dùng voucher
- **THEN** dòng voucher hiện mã thẻ, người bán, lúc dùng
