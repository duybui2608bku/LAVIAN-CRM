## ADDED Requirements

### Requirement: Lịch quá giờ chưa cập nhật luôn hiện ra
Quản lý bán hàng và Đặt lịch SHALL hiện số lịch có giờ hẹn cách hiện tại hơn 12 tiếng mà vẫn "Chưa đến", không phụ thuộc khoảng ngày đang lọc, và SHALL lọc được đúng các lịch đó.

#### Scenario: Lịch tuần trước bị quên
- **WHEN** một lịch tuần trước còn "Chưa đến" và người dùng đang xem Hôm nay
- **THEN** thẻ số vẫn đếm lịch đó; bấm vào thì bảng chỉ hiện các lịch quá giờ

### Requirement: Trạng thái Không đến
Lịch đã qua giờ hẹn SHALL đặt được "Không đến". Lịch Không đến SHALL tính vào Lịch hẹn, SHALL NOT tính vào Đến cơ sở hoặc Huỷ.

#### Scenario: Đánh dấu khách không đến
- **WHEN** Telesales đặt "Không đến" cho lịch hôm qua
- **THEN** lịch ra khỏi danh sách quá giờ, tỉ lệ đến của kỳ giữ lịch này ở mẫu số

#### Scenario: Lịch chưa tới giờ
- **WHEN** người dùng chọn "Không đến" cho lịch ngày mai
- **THEN** hệ thống từ chối và nêu lý do

### Requirement: Bán thẻ làm ngay thì có tour ngay
Khi bán thẻ mà ngày bước đầu của một vùng là hôm nay, hệ thống SHALL tạo bước đó thành tour thật ở trạng thái Chờ nhận. Các bước sau SHALL là dự kiến.

#### Scenario: Khách mua và làm trong ngày
- **WHEN** Sales bán thẻ với ngày bắt đầu hôm nay
- **THEN** Master thấy tour ở Chờ nhận mà không cần ai chốt lịch

#### Scenario: Khách hẹn ngày khác
- **WHEN** ngày bắt đầu là tuần sau
- **THEN** bước đầu là tour dự kiến như trước

### Requirement: Đóng tour tồn hàng loạt
Admin SHALL lọc được tour quá ngày chưa có Master, tour dự kiến quá ngày, tour chờ xác nhận, và SHALL gán Master hoặc xác nhận nhiều tour một lần. Dòng không hợp lệ SHALL được nêu rõ và không chặn các dòng khác.

#### Scenario: Xác nhận 20 tour, 1 tour chưa có Master
- **WHEN** admin chọn 20 tour và bấm Xác nhận
- **THEN** 19 tour được xác nhận, hệ thống nêu tour còn lại thiếu Master

#### Scenario: Master không có nút hàng loạt
- **WHEN** Master mở trang Tour
- **THEN** không thấy chọn nhiều dòng; gọi thẳng action thì bị từ chối

### Requirement: File xuất không bỏ tour trong im lặng
Excel và phiếu tour SHALL ghi số tour bị bỏ vì chưa có Master và SHALL tách công đã xác nhận với chưa xác nhận.

#### Scenario: Xuất tháng có 5 tour chưa có Master
- **WHEN** admin xuất Excel
- **THEN** file ghi "5 tour chưa có Master, chưa tính"

### Requirement: Cập nhật bù không làm sai dữ liệu quảng cáo
Sự kiện khách đến SHALL dùng giờ hẹn làm thời điểm. Lịch cũ hơn 7 ngày SHALL NOT gửi sự kiện.

#### Scenario: Bù lịch 3 tuần trước
- **WHEN** Sales đổi lịch 3 tuần trước sang Đã đến
- **THEN** không có sự kiện ShowUp nào được gửi
