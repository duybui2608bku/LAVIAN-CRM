# lead-form

## MODIFIED Requirements

### Requirement: Lead-form cần đăng nhập
Lead-form SHALL bắt buộc đăng nhập bằng tài khoản CRM (Telesales / Telesales Leader / admin đang làm việc) trước khi xem / gửi. Phiên SHALL lưu trong trình duyệt (iframe SMAX) đến khi đăng xuất. Mọi server action SHALL xác thực phiên; Telesales của khách SHALL lấy theo tài khoản (không còn ô chọn).

#### Scenario: Chưa đăng nhập
- **WHEN** mở lead-form chưa có phiên
- **THEN** hiện form đăng nhập, không hiện form khách

#### Scenario: Tạo khách
- **WHEN** Telesales đã đăng nhập Submit khách mới
- **THEN** khách có Telesales = người đăng nhập

#### Scenario: Tài khoản không phải Telesales
- **WHEN** Sales đăng nhập lead-form
- **THEN** báo không có quyền, đăng xuất
