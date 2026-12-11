## ADDED Requirements

### Requirement: Hoá đơn tour và công Master trừ voucher của thẻ
Hoá đơn tour và công Master SHALL tính trên giá dòng thẻ sau khi chia voucher của thẻ theo tỷ lệ giá các dòng không upsale.

#### Scenario: Thẻ 1 DV có giá, voucher 500k
- **WHEN** thẻ có Shading 1.500.000, 2 dòng 0 đ và voucher 500.000
- **THEN** tour Shading hiện Hoá đơn 1.000.000, công Master Làm mới = 70.000

#### Scenario: DV upsale
- **WHEN** DV được bán thêm vào thẻ đã có voucher
- **THEN** DV đó giữ nguyên giá, không bị chia voucher
