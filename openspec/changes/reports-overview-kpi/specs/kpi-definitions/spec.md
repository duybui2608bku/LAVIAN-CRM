## ADDED Requirements

### Requirement: KPI báo cáo theo tháng
KPI SHALL đặt theo tháng và chỉ quản trị viên sửa được. Tháng chưa đặt SHALL lấy KPI của tháng gần nhất trước đó. Chỉ số cộng dồn SHALL chia theo số ngày của kỳ đang xem; tỉ lệ và trung bình SHALL so thẳng.

#### Scenario: Xem 1 tuần
- **WHEN** KPI Tin nhắn tháng 11 là 3.000 và đang xem 7 ngày của tháng 11
- **THEN** mục tiêu của kỳ là 700

#### Scenario: Tháng mới chưa đặt
- **WHEN** tháng 12 có KPI %Ads 12%, tháng 1 chưa đặt
- **THEN** tháng 1 dùng 12%

### Requirement: Tỉ lệ theo ngày hẹn
Khách đến, Không đến, Hủy và Đổi lịch ở Báo cáo SHALL tính tỉ lệ trên mọi lịch có ngày hẹn trong kỳ.

#### Scenario: Khách đặt từ kỳ trước
- **WHEN** kỳ có 20 lịch theo ngày hẹn, 15 khách đến, trong đó 8 lịch tạo từ kỳ trước
- **THEN** Đến / Lịch hiện 75%
