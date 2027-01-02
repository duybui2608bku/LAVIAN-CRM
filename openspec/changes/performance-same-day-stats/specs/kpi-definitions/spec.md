## ADDED Requirements

### Requirement: Lịch hẹn của Telesales theo ngày hẹn
Trang Hiệu suất cá nhân và bảng Hiệu suất nhân viên Telesales SHALL đếm Lịch hẹn và kết quả theo mọi lịch có ngày hẹn trong kỳ, không kể ngày tạo Booking. Lịch hẹn trong ngày và Khách đến trong ngày SHALL chỉ đếm lịch tạo đúng ngày hẹn.

#### Scenario: Khách đặt hôm trước, đến hôm nay
- **WHEN** xem hôm nay, lịch tạo hôm qua, khách đã đến hôm nay
- **THEN** Lịch hẹn và Khách đến có tính, hai ô trong ngày không tính
