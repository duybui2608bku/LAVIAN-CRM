## MODIFIED Requirements

### Requirement: Công Master
Công SHALL bằng giá dịch vụ trong thẻ (đã trừ phần voucher, `net_price`) nhân tỷ lệ: Làm mới 7%, Dặm 3% mỗi lần, Laser và Plasma 0%, Debt (dữ liệu cũ) 7%. Dịch vụ không tạo tour thì không có công. Thẻ CRM có dịch vụ VIP mày và một dịch vụ môi (nhóm `bibir`), đúng một trong hai giá 0, SHALL chia đôi giá sau voucher của cặp cho hai dịch vụ; cả hai đều có giá thì giữ nguyên.

#### Scenario: Dặm lần 2
- **WHEN** dịch vụ 5.000.000 không voucher, tour Dặm 2
- **THEN** công 150.000

#### Scenario: VIP chưa chia tiền
- **WHEN** thẻ có VIP mày 11.500.000, Nano Lip 0, voucher 500.000, hai Master làm mới mỗi người một dịch vụ
- **THEN** mỗi người có công 385.000

#### Scenario: VIP đã chia tay
- **WHEN** VIP mày 6.000.000, Nano Lip 5.000.000, không voucher
- **THEN** công làm mới là 420.000 và 350.000

#### Scenario: Thẻ không phải VIP
- **WHEN** Hairstroke 4.000.000, Nano Lip 0
- **THEN** công làm mới là 280.000 và 0
