## ADDED Requirements

### Requirement: Nhận thông báo mới ngay
Hệ thống SHALL đăng ký nhận thông báo bằng phiên đăng nhập của nhân viên, và chỉ đăng ký sau khi phiên đó đã nạp xong.

#### Scenario: Mở trang rồi có thông báo mới
- **WHEN** nhân viên mở CRM và sau đó có thông báo gửi cho họ
- **THEN** chuông tăng số chưa đọc mà không cần tải lại trang

#### Scenario: Phiên hết hạn được làm mới
- **WHEN** nhân viên mở CRM lúc phiên đã hết hạn nhưng còn làm mới được
- **THEN** kênh được đăng ký bằng phiên mới

#### Scenario: Rời trang trước khi nạp xong
- **WHEN** trang đóng trước khi nạp xong phiên đăng nhập
- **THEN** không kênh nào được mở
