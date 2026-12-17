## ADDED Requirements

### Requirement: Tạo nhanh khách nhận đúng số điện thoại
Khi ô tìm chỉ gồm chữ số, khoảng trắng và ký tự `+ ( ) . -`, form Tạo nhanh SHALL điền vào ô SĐT; ngược lại SHALL điền vào ô Tên.

#### Scenario: Gõ số rồi tạo nhanh
- **WHEN** Sales gõ `0812 0000 0001` và bấm Tạo nhanh
- **THEN** ô SĐT có số đó, ô Tên trống

### Requirement: Không hiện mục mà người dùng không có quyền
Mọi mục hiện trong drawer mà vai trò mở được SHALL tải được dữ liệu với quyền của vai trò đó, hoặc SHALL bị ẩn.

#### Scenario: Telesales mở lịch hẹn
- **WHEN** Telesales (có `customers.view`, không có `appointments.view`) mở drawer lịch hẹn
- **THEN** Lịch sử thay đổi hiện nội dung, không báo lỗi quyền

#### Scenario: Sales ghi người giới thiệu
- **WHEN** Sales tạo nhanh khách vãng lai và nhập người giới thiệu mới
- **THEN** người giới thiệu được lưu và gắn vào khách

### Requirement: Thông báo dẫn tới đúng khách
Bấm thông báo về một khách SHALL mở đúng khách đó với Telesales (lịch hẹn, bán thẻ, đến giờ liên hệ lại) và Sales (lịch hẹn), kể cả khi đang ở sẵn trang đó.

#### Scenario: Telesales bấm thông báo khách đã đến
- **WHEN** Telesales bấm thông báo
- **THEN** trang Đặt lịch mở sẵn hồ sơ của khách đó

### Requirement: Dùng được bằng cảm ứng
Thao tác chỉ hiện khi rê chuột SHALL luôn hiện trên thiết bị cảm ứng.

#### Scenario: Xoá ảnh trên điện thoại
- **WHEN** người dùng mở form có ảnh trên điện thoại
- **THEN** thấy nút xoá trên từng ảnh
