## ADDED Requirements

### Requirement: Chỉ người quản lý khách sửa được khách
DB SHALL chỉ cho người có `customers.edit` cập nhật trực tiếp bảng khách. Người khác SHALL chỉ ghi được địa chỉ và ghi chú qua RPC. Không tài khoản người dùng nào SHALL xoá cứng được khách.

#### Scenario: Sales tăng tiền cọc qua REST
- **WHEN** Sales gửi PATCH `deposit_amount` lên bảng khách
- **THEN** 0 dòng thay đổi

#### Scenario: Sales sửa địa chỉ trong drawer
- **WHEN** Sales lưu địa chỉ khách ở Quản lý bán hàng
- **THEN** địa chỉ được lưu như trước

#### Scenario: Xoá cứng khách
- **WHEN** Telesales gửi DELETE một khách chưa có lịch
- **THEN** DB từ chối

### Requirement: Thay đổi nhạy cảm của khách có nhật ký
Mỗi lần đổi tiền cọc, người phụ trách, Sales, giai đoạn, người giới thiệu hoặc xoá mềm khách SHALL ghi lại giá trị cũ, giá trị mới, thời điểm và người làm, kể cả khi đổi từ lead-form.

#### Scenario: Telesales sửa cọc ở lead-form
- **WHEN** cọc đổi từ 100.000 thành 200.000
- **THEN** admin xem được ai sửa, lúc nào, số cũ và số mới

### Requirement: Trạng thái đến và xoá lịch theo vai trò
DB SHALL chỉ cho Sales, Master (trạng thái đã thực hiện) và admin đặt trạng thái đã đến, và chỉ cho người có `appointments.delete` xoá mềm lịch.

#### Scenario: Telesales tự đánh đã đến
- **WHEN** Telesales cập nhật `visit_status = arrived` qua REST
- **THEN** DB từ chối

### Requirement: Master không tự đổi cơ sở tính công
Người không phải admin SHALL NOT đổi được loại tour, số lần, cờ dự kiến hoặc xoá tour đã có Master, kể cả khi trả tour.

#### Scenario: Đổi Dặm thành Làm mới
- **WHEN** Master gửi PATCH `service_detail = new` trên tour của mình
- **THEN** DB từ chối, tỷ lệ công giữ nguyên

### Requirement: Ghi chú không giả mạo được
DB SHALL tự ghi người tạo và thời điểm của ghi chú, và SHALL chỉ cho người tạo hoặc admin xoá.

#### Scenario: Gửi ghi chú mang tên người khác
- **WHEN** người dùng gọi RPC với `by_id` của người khác
- **THEN** ghi chú lưu với tên người gọi

### Requirement: Khoá tài khoản cắt hẳn truy cập
Khoá một tài khoản SHALL chặn đăng nhập và làm mới phiên của tài khoản đó.

#### Scenario: Người bị khoá đăng nhập lại
- **WHEN** người bị khoá nhập đúng mật khẩu
- **THEN** Auth từ chối

### Requirement: Không lưu mật khẩu trên máy
Trang đăng nhập SHALL chỉ nhớ email và SHALL xoá mật khẩu đã lưu từ phiên bản cũ.

#### Scenario: Mở trang đăng nhập sau khi cập nhật
- **WHEN** máy còn khoá `lavian-login` cũ có mật khẩu
- **THEN** mật khẩu bị xoá khỏi localStorage, email vẫn điền sẵn
