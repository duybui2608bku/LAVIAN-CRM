## ADDED Requirements

### Requirement: Data theo Telesales
Data của một Telesales SHALL là số khách xuất hiện lần đầu trên SMAX trong kỳ và mang tag tên người đó. Số này SHALL bằng cột Khách mới của người đó ở Báo cáo SMAX. Khách mang tag của hai người SHALL tính cho cả hai.

#### Scenario: Khách chưa gắn tag tên
- **WHEN** khách mới trong kỳ không có tag tên nhân viên nào
- **THEN** khách đó không nằm trong Data của ai

#### Scenario: Nhân viên không có tag tên trên SMAX
- **WHEN** tên tài khoản CRM không khớp tag nào
- **THEN** Data và Tỉ lệ đặt lịch hiện "-", và lịch của người đó không vào tỉ lệ ở dòng Tổng

### Requirement: Khách Follow-up theo Telesales
Khách Follow-up của một Telesales SHALL là số khách có trên SMAX từ trước kỳ, mang tag tên người đó, và trong kỳ có tin nhắn hoặc được gắn tag Booking / đã đến. Số này SHALL bằng cột Khách cũ của người đó ở Báo cáo SMAX.

#### Scenario: Khách cũ nhắn lại
- **WHEN** khách xuất hiện lần đầu tháng 11, nhắn lại ngày 26/12, xem kỳ 26/12
- **THEN** tính vào Khách Follow-up, không tính vào Data

### Requirement: Tỉ lệ đặt lịch theo Telesales
Tỉ lệ của Tổng Booking, Booking mới và Đến trong ngày SHALL chia Data. Tỉ lệ Booking cũ SHALL chia Khách Follow-up. Khách đến / Data SHALL hiện số khách đến kèm tỉ lệ chia Data. Số 0 SHALL hiện "-".

#### Scenario: Có lịch của khách cũ
- **WHEN** Telesales có 100 Data, 50 khách Follow-up, 12 Booking mới và 5 Booking cũ
- **THEN** Tổng Booking hiện 17%, Booking mới 12%, Booking cũ 10%
