## ADDED Requirements

### Requirement: Kết quả lịch hẹn theo Telesales
Bảng Hiệu suất nhân viên Telesales SHALL xếp mỗi lịch có ngày hẹn trong kỳ vào đúng một cột: Khách đến, Khách huỷ, Đổi lịch hoặc Chưa đến. Khách mua SHALL đếm khách đến mà lịch có thẻ chưa huỷ, chưa hoàn hết tiền.

#### Scenario: Cộng các cột
- **WHEN** nhân viên có 10 lịch hẹn, 6 đến, 1 huỷ, 2 đổi lịch
- **THEN** Chưa đến là 1

#### Scenario: Thẻ đã hoàn hết
- **WHEN** khách đã đến, thẻ của lịch đã hoàn hết tiền
- **THEN** tính Khách đến, không tính Khách mua

### Requirement: Tỉ lệ Booking theo tin nhắn
Bảng SHALL chia Booking mới cho Tin nhắn mới, Booking cũ cho Tin nhắn cũ và Tổng Booking cho Tổng tin nhắn. Dòng Tổng SHALL chỉ lấy Booking của nhân viên có tag SMAX làm tử số.

#### Scenario: Nhân viên không có tag SMAX
- **WHEN** nhân viên có 5 Booking mà tên không có tag trên SMAX
- **THEN** ô Tổng Booking hiện 5, không có tỉ lệ
