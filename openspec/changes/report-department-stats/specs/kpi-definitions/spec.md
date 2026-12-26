## ADDED Requirements

### Requirement: Doanh thu và Thực thu
Trên trang Báo cáo, Doanh thu SHALL là giá trị thẻ chưa huỷ tạo trong kỳ (sau voucher). Thực thu SHALL là tiền thu ở thẻ trong kỳ, hoàn tiền trừ ngược. %Ads và Trung bình đơn SHALL tính trên Doanh thu.

#### Scenario: Khách trả một phần
- **WHEN** trong kỳ bán thẻ 8.000.000, khách trả 5.000.000
- **THEN** Doanh thu 8.000.000, Thực thu 5.000.000

### Requirement: Không đến
Không đến SHALL đếm lịch có ngày hẹn trong kỳ, đã qua giờ hẹn mà vẫn Chưa đến.

#### Scenario: Lịch chiều nay
- **WHEN** đang là 13:00, lịch hẹn 16:00 hôm nay còn Chưa đến
- **THEN** chưa tính là Không đến

### Requirement: Booking có cọc
Booking có cọc SHALL đếm lịch tạo trong kỳ mà khách có tiền cọc lớn hơn 0.

#### Scenario: Khách cũ có cọc đặt lịch mới
- **WHEN** khách tạo tháng trước, có cọc, đặt lịch trong kỳ
- **THEN** tính 1 Booking có cọc của kỳ này
