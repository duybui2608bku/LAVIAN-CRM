## ADDED Requirements

### Requirement: Lỗi đọc dữ liệu không giả làm danh sách rỗng
Khi truy vấn của một trang lỗi, trang SHALL hiện thông báo lỗi và cách thử lại, SHALL NOT hiện trạng thái "Chưa có dữ liệu".

#### Scenario: DB không trả lời
- **WHEN** truy vấn danh sách dịch vụ lỗi
- **THEN** trang hiện lỗi và nút Thử lại

#### Scenario: Đúng là chưa có dữ liệu
- **WHEN** truy vấn thành công và không có dòng nào
- **THEN** trang hiện "Chưa có dữ liệu"

### Requirement: Lỗi kiểm quyền không làm mất phiên
Khi không đọc được hồ sơ người dùng do lỗi tạm thời, hệ thống SHALL báo lỗi tạm thời, SHALL NOT coi người dùng là chưa có quyền hoặc đã bị khoá.

#### Scenario: Đọc hồ sơ lỗi mạng
- **WHEN** truy vấn hồ sơ lỗi một lần
- **THEN** người dùng thấy trang lỗi có Thử lại, không bị chuyển tới trang chờ duyệt

### Requirement: Lead-form lưu trọn hoặc không lưu
Gửi lead-form SHALL lưu cả khách và lịch, hoặc không lưu phần nào: lịch lỗi thì khách giữ nguyên, khách lỗi thì lịch vừa tạo được gỡ. Sự kiện đặt lịch SHALL chỉ gửi khi cả khách và lịch đã lưu.

#### Scenario: Lưu khách lỗi
- **WHEN** cập nhật khách bị DB từ chối
- **THEN** không có lịch mới, không có sự kiện gửi Meta, người gửi thấy lý do

### Requirement: Trùng SĐT xét theo chữ số
Hệ thống SHALL coi hai SĐT có cùng chuỗi chữ số là trùng, bất kể dấu cách hay gạch nối.

#### Scenario: Cùng số khác cách viết
- **WHEN** đã có khách `0812-3456-7890` và tạo khách `081234567890`
- **THEN** hệ thống báo trùng và chỉ tới khách cũ

### Requirement: Dọn mã không đổi hành vi
Việc xoá mã không dùng và tách file SHALL NOT đổi chức năng, đường dẫn hay quyền hiện có của trang đang dùng.

#### Scenario: Khách tiềm năng sau khi xoá Nhắc hẹn
- **WHEN** Telesales mở Khách tiềm năng
- **THEN** màu Quá hạn / Hôm nay của lịch gọi lại vẫn đúng
