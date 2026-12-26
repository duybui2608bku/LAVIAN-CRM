## ADDED Requirements

### Requirement: Một số liệu một tên
Số khách tạo trong kỳ SHALL hiện tên "Tiềm năng", và SHALL NOT hiện chữ "Data". Giá trị trung bình mỗi lần mua SHALL hiện tên "Trung bình đơn" ở mọi trang.

#### Scenario: Xem Báo cáo Sales
- **WHEN** quản trị viên mở Báo cáo Sales
- **THEN** ô giá trị trung bình mỗi khách mua tên là "Trung bình đơn"

#### Scenario: Hỏi trợ lý bằng tên cũ
- **WHEN** người dùng hỏi "data hôm nay bao nhiêu"
- **THEN** trợ lý hiểu là số khách tạo hôm nay
