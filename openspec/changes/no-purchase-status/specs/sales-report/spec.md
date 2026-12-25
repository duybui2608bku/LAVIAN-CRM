## ADDED Requirements

### Requirement: Khách không mua
Báo cáo Sales SHALL đếm lịch Đã đến không mua có ngày hẹn trong kỳ theo từng Sales, và đếm theo từng lý do, nhiều nhất trước. Sales SHALL chỉ nhận số của mình. Khách không mua vẫn SHALL nằm trong Khách đến.

#### Scenario: Hai khách chê giá
- **WHEN** kỳ có 5 khách đến, 2 khách không mua vì giá
- **THEN** Khách đến là 5, Không mua là 2, lý do giá là 2 (100%)

### Requirement: Trung bình trên khách mua
Báo cáo SHALL hiện Giá trị thẻ bán chia số khách có thẻ tạo trong kỳ, theo từng Sales và cả team. Mỗi khách SHALL đếm một lần dù mua nhiều thẻ hoặc mua của nhiều Sales.

#### Scenario: Một khách mua hai thẻ
- **WHEN** kỳ có 1 khách mua 2 thẻ, mỗi thẻ 5.000.000
- **THEN** TB / khách mua là 10.000.000
