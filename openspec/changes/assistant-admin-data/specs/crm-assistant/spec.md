## ADDED Requirements

### Requirement: Quản trị viên hỏi số liệu
Trợ lý SHALL tra số liệu thật cho quản trị viên đang hoạt động, theo đúng định nghĩa của trang Báo cáo, và SHALL nói rõ kỳ đang tính. Người khác SHALL NOT tra được, kể cả khi gọi thẳng API.

#### Scenario: Đếm thẻ combo
- **WHEN** quản trị viên hỏi "tháng này bán được mấy thẻ combo"
- **THEN** trợ lý trả số thẻ chưa huỷ có cả mày lẫn môi, bán từ ngày 1 tới hôm nay

#### Scenario: Doanh thu
- **WHEN** quản trị viên hỏi doanh thu một kỳ
- **THEN** số Rupiah bằng Doanh thu ở trang Báo cáo cùng kỳ

#### Scenario: Nhân viên gọi thẳng hàm
- **WHEN** tài khoản không phải quản trị viên gọi `assistant_query`
- **THEN** DB báo `forbidden`

### Requirement: Chỉ đọc, không lộ thông tin khách
Trợ lý SHALL NOT sửa dữ liệu và SHALL NOT trả tên, SĐT, địa chỉ, tin nhắn của khách.

#### Scenario: Đòi xoá thẻ
- **WHEN** quản trị viên bảo trợ lý xoá một thẻ
- **THEN** trợ lý nói chỉ xem được và chỉ cách làm trên CRM
