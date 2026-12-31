## ADDED Requirements

### Requirement: KPI báo cáo theo tháng
KPI SHALL đặt theo tháng và chỉ quản trị viên sửa được. Tháng chưa đặt SHALL lấy KPI của tháng gần nhất trước đó. Chỉ số cộng dồn SHALL chia theo số ngày của kỳ đang xem; tỉ lệ và trung bình SHALL so thẳng.

#### Scenario: Xem 1 tuần
- **WHEN** KPI Tin nhắn tháng 11 là 3.000 và đang xem 7 ngày của tháng 11
- **THEN** mục tiêu của kỳ là 700

#### Scenario: Tháng mới chưa đặt
- **WHEN** tháng 12 có KPI %Ads 12%, tháng 1 chưa đặt
- **THEN** tháng 1 dùng 12%

### Requirement: Lịch hẹn ở Báo cáo
Ô Lịch hẹn ở trang Báo cáo SHALL đếm mọi lịch có ngày hẹn trong kỳ, kể cả Booking tạo từ kỳ trước, và SHALL là mẫu số của Lịch hẹn mới, Hủy / Đổi lịch và Khách đến. Lịch hẹn mới SHALL đếm lịch có cả ngày hẹn và ngày tạo Booking trong kỳ. Trang không có ô Không đến. Bảng nhân viên Telesales và Hiệu suất cá nhân vẫn đếm Lịch hẹn trong số Booking tạo trong kỳ.

#### Scenario: Cộng khớp
- **WHEN** kỳ có 368 khách đến, 184 hủy hoặc đổi, 41 không đến, 1 lịch chưa tới giờ
- **THEN** Lịch hẹn hiện 594

#### Scenario: Lịch hẹn mới của hôm nay
- **WHEN** xem hôm nay, có 1 Booking tạo hôm nay hẹn hôm nay, 1 Booking tạo hôm qua hẹn hôm nay
- **THEN** Lịch hẹn hiện 2, Lịch hẹn mới hiện 1 - 50%

### Requirement: Khách mua ở Báo cáo
Khách mua ở trang Báo cáo SHALL đếm khách đến trong kỳ có lịch đã bán thẻ. Không mua SHALL bằng Khách đến trừ Khách mua.

#### Scenario: Thẻ bán sau ngày khách đến
- **WHEN** khách đến 30/11, thẻ tạo 01/12
- **THEN** tính Khách mua của tháng 11, doanh thu của tháng 12

### Requirement: Khách đến trên Tin nhắn
% Khách đến / Tin nhắn SHALL lấy mọi khách đến trong kỳ chia cho Tin nhắn, cùng tử số với ô Khách đến.

#### Scenario: Khớp ô Khách đến
- **WHEN** ngày có 135 tin nhắn và 10 khách đến, trong đó 2 người được tạo cùng ngày
- **THEN** ô hiện 8% (10 / 135)
