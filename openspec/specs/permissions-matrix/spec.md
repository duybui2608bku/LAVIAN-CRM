# permissions-matrix Specification

## Purpose

Ai được xem và sửa gì trong CRM. Luật nằm ở 3 lớp cùng một bộ khoá quyền: giao diện + server action (`lib/permissions.ts`, `lib/auth.ts`) và RLS + trigger trong DB (`has_permission`).

## Requirements

### Requirement: Quyền theo bộ phận
Hệ thống SHALL cấp quyền theo bộ phận bằng khoá `<module>.<hành động>` lưu ở bảng `department_permissions`; chỉ quản trị viên được sửa bảng này. Quản trị viên luôn có mọi quyền. Tài khoản bị khoá SHALL NOT có quyền nào.

#### Scenario: Tài khoản bị khoá
- **WHEN** một tài khoản `status` khác `active` gọi bất kỳ bảng nghiệp vụ nào
- **THEN** `has_permission` trả false và không có dòng nào được đọc hay ghi

#### Scenario: Đổi quyền có hiệu lực ngay
- **WHEN** quản trị viên bỏ quyền `cards.edit` của một bộ phận
- **THEN** người của bộ phận đó không tạo, không thu tiền được ở cả giao diện lẫn gọi thẳng DB

### Requirement: Trang chủ theo quyền
Hệ thống SHALL đưa người dùng tới trang đầu tiên họ được xem, và SHALL chặn đường dẫn của module không có quyền xem. Riêng lịch hẹn SHALL cho phép sửa mà không cần quyền xem trang Quản lý bán hàng.

#### Scenario: Telesales sửa lịch
- **WHEN** Telesales có `appointments.edit` nhưng không có `appointments.view`
- **THEN** tạo và xác nhận được lịch ở trang Khách hàng / Đặt lịch, không thấy menu Quản lý bán hàng

### Requirement: Phạm vi khách hàng
Hệ thống SHALL cho đọc khách khi có quyền liên quan tới khách, lịch, thẻ hoặc báo cáo; người chỉ có quyền tour SHALL chỉ đọc được khách đang có tour.

#### Scenario: Master mở danh sách khách
- **WHEN** Master đọc bảng khách
- **THEN** chỉ nhận khách có ít nhất 1 tour chưa xoá

### Requirement: Hồ sơ 360° theo vai trò
Hệ thống SHALL ẩn phần không được xem ngay ở server: Quản trị viên, Telesales Leader, Sales, Sales Leader xem đủ; Master và Master Leader chỉ xem ảnh, không xem tài chính và tin nhắn, không sửa; Telesales và CSKH xem tin nhắn và sửa được, không xem tài chính và ảnh. Master SHALL chỉ thấy lịch của mình.

#### Scenario: Telesales mở hồ sơ
- **WHEN** Telesales mở hồ sơ 360° của một khách đã mua
- **THEN** dữ liệu gửi về máy không có số tiền và không có ảnh

### Requirement: Thao tác chỉ quản trị viên
Hệ thống SHALL chỉ cho quản trị viên: huỷ thẻ, duyệt hoàn tiền, xoá khoản thu, xác nhận tour, gán Master cho tour, quản lý tài khoản và quyền.

#### Scenario: Sales xoá khoản thu
- **WHEN** Sales gọi thẳng DB để xoá một khoản thu
- **THEN** RLS chặn, không dòng nào bị xoá

### Requirement: Duyệt nghỉ phép
Hệ thống SHALL cho quản trị viên và Telesales Leader duyệt đơn nghỉ; người xin chỉ sửa được đơn của mình khi còn chờ duyệt, và chỉ để huỷ.

#### Scenario: Người khác xem đơn
- **WHEN** một nhân viên mở lịch nghỉ
- **THEN** chỉ thấy đơn của mình và đơn đã duyệt
