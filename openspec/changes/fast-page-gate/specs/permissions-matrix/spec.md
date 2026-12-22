## ADDED Requirements

### Requirement: Kiểm quyền ở từng trang
Mỗi trang sau đăng nhập SHALL tự kiểm trạng thái tài khoản và quyền mở trang trước khi hiện nội dung. Lớp proxy SHALL chỉ kiểm phiên đăng nhập và SHALL NOT đọc DB.

#### Scenario: Gõ địa chỉ trang không có quyền
- **WHEN** Sales gõ thẳng `/customers`
- **THEN** được đưa về trang chủ của mình, không nhận dữ liệu của trang đó

#### Scenario: Tài khoản bị khoá đang mở app
- **WHEN** quản trị viên khoá một tài khoản và người đó mở trang khác
- **THEN** được đưa tới `/banned`, kể cả khi chuyển trang trong app
