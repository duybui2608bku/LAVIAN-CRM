## ADDED Requirements

### Requirement: Phần trăm làm tròn lên
Phần trăm tính từ phép chia hai số liệu SHALL hiện số nguyên, làm tròn lên. Sắp xếp theo cột phần trăm SHALL dùng số chưa làm tròn.

#### Scenario: Có phần lẻ
- **WHEN** 121 Booking trên 1.000 tin nhắn
- **THEN** hiện 13%

#### Scenario: Số tròn
- **WHEN** 7 Booking trên 100 tin nhắn
- **THEN** hiện 7%
