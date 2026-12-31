## ADDED Requirements

### Requirement: Nhân viên chỉ thấy số của mình
Telesales SHALL chỉ nhận số đếm và mục tiêu của chính mình, khoá ở server và RLS. Tab KPI của họ SHALL NOT có nút Thiết lập KPI, ô chọn người, bảng xếp hạng.

#### Scenario: Telesales mở tab KPI
- **WHEN** một Telesales mở tab KPI
- **THEN** chỉ thấy 5 ô số và mục tiêu của mình

### Requirement: Chỉ quản trị viên đặt KPI
Chỉ quản trị viên SHALL ghi được KPI. Trưởng nhóm Telesales SHALL xem được cả đội nhưng không đặt được.

#### Scenario: Trưởng nhóm
- **WHEN** Trưởng nhóm Telesales mở tab KPI
- **THEN** thấy bảng xếp hạng, không thấy nút Thiết lập KPI

### Requirement: Mục tiêu theo tháng
Mục tiêu cả đội và từng người SHALL lưu riêng theo tháng. Tháng chưa đặt SHALL lấy tháng gần nhất trước đó; để trống là thôi đặt từ tháng đó.

#### Scenario: Tháng sau chưa đặt
- **WHEN** tháng 12 đặt Booking 1.240, tháng 1 chưa đặt
- **THEN** tháng 1 dùng mục tiêu 1.240

### Requirement: Điểm KPI
Điểm KPI SHALL là trung bình % đạt của các chỉ số có mục tiêu, mỗi chỉ số tối đa 100%. Thiếu số của chỉ số nào có mục tiêu thì SHALL hiện "—".

#### Scenario: Vượt một chỉ số
- **WHEN** hai chỉ số đạt 50% và 120%
- **THEN** Điểm KPI là 75/100

### Requirement: Hoa hồng và thưởng
Hoa hồng của 1 người SHALL bằng mức theo tỉ lệ Khách đến / Tin nhắn mới trong tháng (chưa làm tròn) nhân mọi khách đến của người đó: dưới 5% là 0; 5% đến 8% là 20.000; trên 8% đến dưới 10% là 30.000; 10% đến dưới 12% là 40.000; 12% đến 15% là 60.000; trên 15% là 100.000 Rupiah. Mỗi khách đặt và đến cùng ngày SHALL cộng 50.000. Không có tin nhắn mới thì hoa hồng bằng 0. Cả đội SHALL là tổng từng người.

#### Scenario: Trên 15%
- **WHEN** một người có 714 tin nhắn mới, 134 khách đến, 27 khách đến cùng ngày
- **THEN** hoa hồng là 13.400.000, thưởng là 1.350.000

#### Scenario: Chưa có số tin nhắn
- **WHEN** tên nhân viên không có tag trên SMAX
- **THEN** hoa hồng hiện "—", ô cả đội ghi rõ là chưa gồm người đó

### Requirement: Việc cần làm
Bấm một việc SHALL mở danh sách khách đã lọc theo việc đó và người đang xem. Trả lời tin nhắn mới chỉ hiện số vì trả lời khách làm trên SMAX.

#### Scenario: Khách quá giờ hẹn
- **WHEN** bấm Gọi khách quá giờ hẹn
- **THEN** trang Đặt lịch mở với các lịch trong tháng đã quá giờ mà khách chưa đến

### Requirement: Nguồn Tin nhắn mới
Khi xem cả đội, Tin nhắn mới và Khách đến / Tin nhắn mới SHALL tính theo tin nhắn quảng cáo Facebook. Số từng người, bảng xếp hạng và hoa hồng SHALL tính theo khách mới SMAX.

#### Scenario: Facebook lỗi
- **WHEN** token Facebook hết hạn
- **THEN** 2 ô của cả đội hiện "—" kèm cảnh báo, bảng xếp hạng và hoa hồng vẫn có số
