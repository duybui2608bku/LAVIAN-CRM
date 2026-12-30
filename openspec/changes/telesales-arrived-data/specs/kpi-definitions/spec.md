## ADDED Requirements

### Requirement: Tỉ lệ khách đến trên Data
Cột cuối bảng Hiệu suất nhân viên Telesales SHALL là Khách đến chia Tin nhắn mới (Data). Dòng Tổng SHALL chỉ lấy Khách đến của nhân viên có tag SMAX làm tử số.

#### Scenario: Có Data
- **WHEN** nhân viên có 200 Tin nhắn mới và 30 Khách đến
- **THEN** cột Khách đến / Data hiện 15%

#### Scenario: Không có tag SMAX
- **WHEN** tên nhân viên không có tag trên SMAX
- **THEN** cột hiện "-" kèm lý do khi rê chuột
