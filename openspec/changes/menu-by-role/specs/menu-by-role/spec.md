## ADDED Requirements

### Requirement: Menu theo vai trò
Menu SHALL chỉ hiện trang người xem mở được; tên trang cha không có quyền SHALL NOT hiện khi chỉ còn 1 mục con. Nhóm "Quản trị" SHALL chỉ hiện với quản trị viên.

#### Scenario: Sales mở app
- **WHEN** Sales có quyền lịch hẹn và thẻ, không có quyền tour
- **THEN** menu có Quản lý bán hàng, Thẻ liệu trình, Lịch sử bán thêm, Báo cáo Sales và các trang chung; không có Tour, Khách hàng, Báo cáo Telesales

#### Scenario: Telesales mở app
- **WHEN** Telesales mở menu
- **THEN** không thấy thẻ liệu trình, Báo cáo Sales hay Tour

### Requirement: Đường dẫn cùng luật với menu
Đường dẫn của mục không hiện trong menu SHALL bị chuyển về trang chủ.

#### Scenario: Gõ thẳng địa chỉ
- **WHEN** Sales mở `/customers/bookings` hoặc `/reports/telesales`
- **THEN** được đưa về trang chủ của mình
