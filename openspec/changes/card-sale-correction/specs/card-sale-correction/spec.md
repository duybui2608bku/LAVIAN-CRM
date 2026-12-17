## ADDED Requirements

### Requirement: Giá trị thẻ không thấp hơn tiền đã nhận
Xoá dòng SHALL bị chặn khi giá trị còn lại sau voucher thấp hơn cọc đã trừ cộng các khoản đã thu.

#### Scenario: Xoá dịch vụ trên thẻ đã thu đủ
- **WHEN** thẻ 8.000.000 đã thu đủ và Sales xoá dòng 3.000.000
- **THEN** hệ thống từ chối và hướng dẫn hoàn tiền trước

### Requirement: Thu và hoàn luôn có chỗ ghi
Form thu/hoàn SHALL hiện khi công nợ khác 0. Chỉ admin SHALL ghi được khoản âm; DB SHALL từ chối khoản âm của người khác.

#### Scenario: Sales nhập số âm
- **WHEN** Sales gửi khoản thu −500.000
- **THEN** DB từ chối, giao diện chỉ tới Yêu cầu hoàn

### Requirement: Bán thêm vùng mới có lộ trình
Khi bán thêm dịch vụ của vùng chưa có tour nào trên thẻ, hệ thống SHALL lập lộ trình bắt đầu từ hôm nay.

#### Scenario: Bán thêm môi vào thẻ mày
- **WHEN** Sales bán thêm dịch vụ môi vào thẻ đã có tour mày
- **THEN** thẻ có tour cho môi, lộ trình mày không đổi

### Requirement: Đã làm nghĩa là có Master làm
Trạng thái thẻ và gợi ý hoàn tiền SHALL chỉ tính tour có Master và có ngày không sau hôm nay. Việc chặn vượt số buổi SHALL tiếp tục tính mọi tour đã tạo.

#### Scenario: Thẻ 1 buổi, tour chờ nhận
- **WHEN** tour duy nhất của thẻ chưa có Master
- **THEN** thẻ là "Đang dùng", gợi ý hoàn tính buổi này là chưa làm, và không tạo thêm được tour thứ hai

### Requirement: Chốt lịch theo từng vùng
Tour dự kiến sớm nhất của mỗi vùng SHALL chốt được độc lập với vùng khác trên cùng thẻ.

#### Scenario: Thẻ có mày và môi cùng ngày dự kiến
- **WHEN** người dùng chốt tour môi trước
- **THEN** tour môi được chốt, tour mày giữ dự kiến

### Requirement: Bán thẻ không báo lỗi giả
Khi thẻ đã tạo nhưng lập lộ trình thất bại, hệ thống SHALL báo bán thành công kèm cảnh báo chưa có lộ trình.

#### Scenario: Lỗi mạng khi lập lộ trình
- **WHEN** bước lập lộ trình lỗi
- **THEN** danh sách hiện thẻ mới, người bán thấy cảnh báo, không bị yêu cầu bán lại

### Requirement: Số buổi mặc định theo dịch vụ
Drawer bán thẻ SHALL điền sẵn số buổi theo cấu hình của dịch vụ; người bán SHALL sửa được.

#### Scenario: Dịch vụ cấu hình 2 buổi
- **WHEN** Sales chọn dịch vụ đó
- **THEN** số buổi là 2 và lộ trình có bước Dặm
