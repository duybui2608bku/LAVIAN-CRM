## ADDED Requirements

### Requirement: Tỉ lệ mua theo Sales
Bảng Theo từng Sales SHALL hiện Khách mua kèm tỉ lệ chia Khách đến. Khách mua SHALL đếm khách có thẻ chưa huỷ tạo trong kỳ, mỗi khách một lần.

#### Scenario: Khách mua hai thẻ
- **WHEN** 10 khách đến, 5 khách mua, trong đó 1 khách mua 2 thẻ
- **THEN** Khách mua hiện 5 và 50%

### Requirement: Số thẻ bán thêm
Cột Bán thêm SHALL kèm số thẻ có dịch vụ bán thêm trong kỳ, tính cả thẻ của kỳ trước.

#### Scenario: Một thẻ bán thêm hai dịch vụ
- **WHEN** một thẻ được bán thêm 2 dịch vụ trong kỳ
- **THEN** đếm 1 thẻ
