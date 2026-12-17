## ADDED Requirements

### Requirement: Ảnh khách không có đường dẫn công khai
Ảnh tour, ảnh xác nhận cọc và ảnh thanh toán SHALL lưu ở kho riêng tư và SHALL chỉ xem được qua máy chủ sau khi kiểm đăng nhập và quyền. Đường dẫn tạm SHALL hết hạn trong vòng 5 phút.

#### Scenario: Mở link khi chưa đăng nhập
- **WHEN** người ngoài mở đường dẫn ảnh lưu trong CRM
- **THEN** nhận 404, không thấy ảnh

#### Scenario: Nhân viên đã nghỉ
- **WHEN** tài khoản đã khoá mở đường dẫn ảnh đã lưu từ trước
- **THEN** nhận 404

### Requirement: Quyền xem ảnh theo vai trò
Ảnh tour SHALL theo ma trận xem ảnh trước/sau của hồ sơ khách, cộng người có quyền xem trang Tour. Ảnh thanh toán SHALL chỉ cho người xem được tài chính hoặc thẻ. Ảnh xác nhận cọc SHALL cho thêm người xem được danh sách khách hoặc lịch hẹn.

#### Scenario: Master xem tour của mình
- **WHEN** Master mở tour mình nhận
- **THEN** ảnh hiện bình thường trên điện thoại

#### Scenario: Master mở ảnh chuyển khoản
- **WHEN** Master gọi thẳng đường dẫn ảnh thanh toán
- **THEN** nhận 404

### Requirement: Tải ảnh giữ như cũ với người dùng
Thao tác chụp, chọn, dán ảnh SHALL không đổi. Giới hạn 10 MB và kiểm loại file thật SHALL được giữ. Máy chủ SHALL từ chối đường dẫn ngoài cho ba loại ảnh này.

#### Scenario: Telesales dán ảnh cọc ở lead-form trong SMAX
- **WHEN** Telesales dán ảnh chuyển khoản
- **THEN** ảnh tải lên kho riêng tư, xem trước được, lưu cùng khách

#### Scenario: Gửi link ngoài
- **WHEN** ai đó gọi action với ảnh là URL ngoài
- **THEN** máy chủ từ chối

### Requirement: Chuyển ảnh cũ không mất ảnh
Mọi ảnh cũ thuộc ba loại SHALL được chuyển sang kho riêng tư. Đường dẫn trong DB SHALL chỉ đổi sau khi bản mới đã được xác minh, và việc chuyển SHALL chạy lại được.

#### Scenario: Script dừng ở ảnh thứ 60
- **WHEN** chạy lại script
- **THEN** 59 ảnh đầu được bỏ qua, các ảnh còn lại được chuyển
