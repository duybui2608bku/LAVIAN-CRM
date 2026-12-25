## ADDED Requirements

### Requirement: Data theo Telesales
Data của một Telesales SHALL là số khách xuất hiện lần đầu trên SMAX trong kỳ và mang tag tên người đó. Số này SHALL lệch không quá 1% so với cột Khách mới của người đó ở Báo cáo SMAX khi người đó có từ 100 khách. Khách mang tag của hai người SHALL tính cho cả hai.

#### Scenario: Khách chưa gắn tag tên
- **WHEN** khách mới trong kỳ không có tag tên nhân viên nào
- **THEN** khách đó không nằm trong Data của ai

#### Scenario: Nhân viên không có tag tên trên SMAX
- **WHEN** tên tài khoản CRM không khớp tag nào
- **THEN** Data và Tỉ lệ đặt lịch hiện "-", và lịch của người đó không vào tỉ lệ ở dòng Tổng

### Requirement: Tỉ lệ đặt lịch theo Telesales
Tỉ lệ đặt lịch SHALL là Lượt đặt lịch mới chia Data.

#### Scenario: Có lịch của khách cũ
- **WHEN** Telesales có 100 Data, 12 lượt đặt lịch mới và 3 lượt đặt lịch cũ
- **THEN** Tỉ lệ đặt lịch là 12%
