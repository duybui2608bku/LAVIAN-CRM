## ADDED Requirements

### Requirement: Doanh số, Doanh thu, Công nợ
Doanh số SHALL là tổng giá trị thẻ chưa huỷ. Doanh thu SHALL là tiền đã thu của cùng các thẻ đó. Doanh số trừ Doanh thu SHALL luôn bằng Công nợ.

#### Scenario: Thẻ còn nợ
- **WHEN** thẻ 9.000.000, khách đã trả 3.000.000
- **THEN** Doanh số 9.000.000, Doanh thu 3.000.000, Công nợ 6.000.000

### Requirement: Thực thu
Thực thu SHALL cộng mọi tiền nhận trong kỳ theo ngày nhận: cọc, tiền thu ở thẻ chưa huỷ, trừ tiền hoàn theo ngày hoàn. Mỗi khoản SHALL tính đúng một lần.

#### Scenario: Cọc rồi mới mua
- **WHEN** khách cọc 500.000 ngày 30/11, mua thẻ trừ cọc ngày 05/12 và trả thêm 2.000.000
- **THEN** tháng 11 có Thực thu 500.000, tháng 12 có 2.000.000

#### Scenario: Chỉ cọc
- **WHEN** khách cọc 500.000 mà chưa có thẻ
- **THEN** Thực thu có 500.000, Doanh số và Doanh thu không đổi

#### Scenario: Trả nợ kỳ sau
- **WHEN** thẻ bán tháng 11, khách trả nốt 1.000.000 tháng 12
- **THEN** Thực thu tháng 12 có 1.000.000, Doanh số tháng 12 không đổi

#### Scenario: Huỷ thẻ đã trừ cọc
- **WHEN** thẻ bị huỷ
- **THEN** cọc vẫn tính một lần ở ngày nhận

### Requirement: Hoa hồng không theo Thực thu mới
Hoa hồng Sales SHALL vẫn bằng 0,5% tiền thu ở thẻ, cọc tính vào ngày bán thẻ.

#### Scenario: Cọc tháng trước
- **WHEN** cọc nhận tháng 11, trừ vào thẻ bán tháng 12
- **THEN** hoa hồng phần cọc tính ở tháng 12
