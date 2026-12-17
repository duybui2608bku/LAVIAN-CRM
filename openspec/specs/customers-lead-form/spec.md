# customers-lead-form Specification

## Purpose

Hồ sơ khách và form lead nhúng trong SMAX. Luật ở `lib/customer-options.ts`, `lib/phone.ts`, `app/lead-form/actions.ts` và trigger trên `customers`.

## Requirements

### Requirement: Một số điện thoại một khách
Khách chưa xoá SHALL NOT trùng số điện thoại. Số di động Indonesia được chuẩn hoá về dạng `0812-0000-1243` trước khi lưu (đầu 62 đổi thành 0); số nước khác giữ nguyên. Khách Instagram SHALL được để trống số; khách WhatsApp luôn phải có số.

#### Scenario: Tạo khách trùng số
- **WHEN** nhập số đã có ở khách khác chưa xoá
- **THEN** bị chặn, báo số đã có

#### Scenario: Hai khách Instagram không số
- **WHEN** tạo hai khách Instagram để trống số
- **THEN** cả hai đều lưu được

### Requirement: Đăng nhập form lead
Trang `/lead-form` mở công khai để nhúng trong SMAX, nhưng mọi đọc ghi SHALL cần phiên của Telesales, Telesales Leader hoặc quản trị viên đang hoạt động.

#### Scenario: Chưa đăng nhập
- **WHEN** mở form không có phiên hợp lệ
- **THEN** chỉ thấy màn đăng nhập, không đọc được dữ liệu khách

### Requirement: Nhận ra khách cũ
Form SHALL tìm khách theo mã SMAX, không có thì theo số điện thoại, rồi điền sẵn dữ liệu hiện có để không ghi đè. Khách mới SHALL có người phụ trách là người đang đăng nhập; khách cũ giữ người phụ trách.

#### Scenario: Khách Instagram chuyển sang WhatsApp
- **WHEN** mã SMAX mới nhưng số điện thoại đã có
- **THEN** cập nhật khách cũ, không tạo khách mới

### Requirement: Trường bắt buộc theo giai đoạn
Vừa chọn Đã đặt lịch SHALL bắt buộc có lịch hẹn. Tiềm năng, Cân nhắc, Đã đặt lịch, Đã mua SHALL bắt buộc có nhóm dịch vụ. Đã đến SHALL chỉ do hệ thống đặt.

#### Scenario: Cập nhật khách đang Đã đặt lịch
- **WHEN** sửa địa chỉ của khách đã ở Đã đặt lịch
- **THEN** không bắt tạo thêm lịch

### Requirement: Liên hệ lại
Khách Tiềm năng hoặc Cân nhắc SHALL có thể đặt ngày liên hệ lại; rời hai giai đoạn này thì ngày bị xoá, và nếu sang Đã đặt cọc trở lên thì ghi nhận chuyển đổi.

#### Scenario: Khách đặt lịch
- **WHEN** khách Tiềm năng chuyển sang Đã đặt lịch
- **THEN** `converted_at` được ghi, ngày liên hệ lại về trống

### Requirement: Tiền cọc
Tiền cọc của khách SHALL NOT giảm xuống dưới phần đã trừ vào các thẻ chưa huỷ.

#### Scenario: Giảm cọc
- **WHEN** cọc 1.000.000 đã trừ vào thẻ, sửa còn 500.000
- **THEN** bị chặn với lỗi `deposit_below_used`

### Requirement: Ảnh khách riêng tư
Ảnh khách và ảnh chuyển khoản SHALL lưu ở kho riêng tư, chỉ mở qua máy chủ sau khi kiểm quyền hoặc bằng liên kết tạm có hạn.

#### Scenario: Mở liên kết khi chưa đăng nhập
- **WHEN** mở đường dẫn ảnh không có phiên CRM
- **THEN** không xem được ảnh
