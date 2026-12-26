## MODIFIED Requirements

### Requirement: Khách không mua
Báo cáo Sales SHALL đếm là không mua: lịch Đã đến không mua trong kỳ, và khách có lịch gần nhất (chưa huỷ / đổi) trong kỳ, cách hôm nay từ 2 ngày, chưa có thẻ, không có tiền cọc. Tỉ lệ chốt SHALL bằng Số thẻ chia tổng Khách đến và khách không mua còn Chưa đến. Khách không mua chưa có lý do SHALL vào dòng Chưa ghi lý do. Sales SHALL chỉ nhận số của mình.

#### Scenario: Khách hẹn không thành thẻ
- **WHEN** hôm nay 26/12, khách hẹn 20/12, lịch còn Chưa đến, chưa có thẻ, không cọc
- **THEN** tính 1 Không mua và 1 khách có hẹn

#### Scenario: Khách có cọc
- **WHEN** cùng khách đó nhưng có tiền cọc
- **THEN** không tính là không mua

#### Scenario: Hẹn hôm qua
- **WHEN** khách hẹn 25/12, chưa có thẻ
- **THEN** chưa tính là không mua
