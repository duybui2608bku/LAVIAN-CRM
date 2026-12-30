## ADDED Requirements

### Requirement: Lịch hẹn là con của Booking
Lịch hẹn ở trang Báo cáo, bảng Hiệu suất nhân viên Telesales và trang Hiệu suất cá nhân SHALL đếm lịch có cả ngày tạo và ngày hẹn trong kỳ. Booking SHALL NOT bị trừ đi Lịch hẹn. Kết quả ở bảng và trang Hiệu suất cá nhân SHALL chỉ tính trong số Lịch hẹn này.

#### Scenario: Booking hẹn sang tháng sau
- **WHEN** tháng 1 tạo 15 Booking, 7 lịch hẹn trong tháng 1, 8 lịch hẹn các tháng sau
- **THEN** Booking hiện 15, Lịch hẹn hiện 7

#### Scenario: Booking từ kỳ trước
- **WHEN** lịch tạo tháng 12, khách đến tháng 1
- **THEN** ô Đã đến của tháng 1 có tính, Lịch hẹn, bảng nhân viên và Hiệu suất cá nhân của tháng 1 không tính
