## ADDED Requirements

### Requirement: Giai đoạn không lùi dưới thực tế
DB SHALL giữ giai đoạn khách không thấp hơn mức mà thẻ và lịch chứng minh: còn thẻ CRM chưa huỷ là "Đã mua"; từng đến là ít nhất "Đã đến cơ sở"; có lịch chờ từ hôm nay là ít nhất "Đã đặt lịch".

#### Scenario: Telesales gửi lead-form cho khách đã mua
- **WHEN** khách có thẻ và Telesales chọn "Đã đặt lịch" để hẹn Dặm
- **THEN** lịch được tạo, các trường khác được lưu, giai đoạn vẫn "Đã mua"

#### Scenario: Huỷ thẻ duy nhất
- **WHEN** admin huỷ thẻ duy nhất của khách đã đến
- **THEN** giai đoạn về "Đã đến cơ sở"

#### Scenario: Gỡ trạng thái đã đến của khách có cọc
- **WHEN** Sales sửa lại lịch duy nhất từ Đã đến về Chưa đến và khách có tiền cọc
- **THEN** giai đoạn về "Đã đặt cọc"

### Requirement: Không chọn tay Đã mua
Giao diện SHALL NOT cho chọn "Đã mua". Giai đoạn này SHALL chỉ đến từ việc bán thẻ.

#### Scenario: Mở ô giai đoạn
- **WHEN** Telesales mở ô giai đoạn ở form khách hoặc lead-form
- **THEN** không có lựa chọn "Đã mua", trừ khi khách đang ở giai đoạn đó thì chỉ xem

### Requirement: Lưu form không ghi đè trường người khác vừa sửa
Form khách SHALL chỉ gửi những trường người dùng đã đổi.

#### Scenario: Hai người cùng mở một khách
- **WHEN** A đổi địa chỉ trong lúc B vừa đổi người phụ trách
- **THEN** cả hai thay đổi đều còn

### Requirement: Danh sách khách lỡ lịch
Trang Khách tiềm năng SHALL có tab Lỡ lịch gồm khách "Đã đặt lịch" hoặc "Đã đặt cọc" có ít nhất một lịch đã qua, không có lịch từ hôm nay trở đi, chưa từng đến và không có thẻ. Khách có cọc SHALL xếp trước. Tab SHALL lọc được theo khoảng ngày hẹn cũ.

#### Scenario: Khách lỡ hẹn được đặt lịch lại
- **WHEN** Telesales tạo lịch mới cho khách trong tab
- **THEN** khách ra khỏi tab ngay

### Requirement: Mỗi Telesales thấy việc của mình trước
Với Telesales, Khách tiềm năng và Đặt lịch SHALL mặc định lọc khách mình phụ trách và SHALL bỏ lọc được. Leader và admin SHALL thấy tất cả.

#### Scenario: Telesales mở trang
- **WHEN** Telesales mở Khách tiềm năng
- **THEN** chỉ thấy khách của mình, số đếm ở các tab theo bộ lọc đó

### Requirement: Ghi nhận cuộc gọi bằng một thao tác
Danh sách gọi lại SHALL cho hẹn lại sau 1, 3 hoặc 7 ngày kèm ghi chú trong một lần lưu. Giờ nhắc mặc định khi chọn Tiềm năng hoặc Cân nhắc SHALL là 10:00 ngày hôm sau.

#### Scenario: Khách chưa nghe máy
- **WHEN** Telesales bấm "Đã gọi", chọn +3 ngày, ghi "không nghe máy"
- **THEN** lịch nhắc dời 3 ngày, ghi chú được lưu, khách ra khỏi tab Quá hạn

### Requirement: Tiền cọc rõ nghĩa
Chọn "Đã đặt cọc" SHALL bắt buộc số tiền lớn hơn 0. Ô cọc SHALL ghi là tổng đã cọc và SHALL hiện phần đã trừ vào thẻ và phần còn lại.

#### Scenario: Khách cọc lần hai
- **WHEN** khách đã cọc 100.000 (đã trừ vào thẻ) và cọc thêm 100.000
- **THEN** Telesales thấy "Đã trừ 100.000 · Còn 0", nhập tổng 200.000, còn lại 100.000

### Requirement: Khách luôn có người đang làm việc phụ trách
Khoá tài khoản SHALL hiện số khách và số lịch chờ đang đứng tên, và SHALL cho chọn người nhận trước khi khoá. Nơi tạo lịch và lead-form SHALL coi người phụ trách không còn hoạt động như trống và gán người đang thao tác.

#### Scenario: Khoá Telesales nghỉ việc
- **WHEN** admin khoá tài khoản đang giữ 30 khách và chọn người nhận
- **THEN** 30 khách và lịch chờ chuyển sang người nhận trong cùng thao tác

#### Scenario: Khách của người đã khoá nhắn lại
- **WHEN** Telesales khác gửi lead-form cho khách đó
- **THEN** khách được gán cho người gửi, không báo lỗi
