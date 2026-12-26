## ADDED Requirements

### Requirement: Thời tiết chi nhánh trên header
Header SHALL hiện thời tiết hôm nay của phường có chi nhánh cho mọi người đã đăng nhập, chia 2 buổi theo giờ UTC+7: Sáng (08:00–12:00) và Chiều (12:00–20:00). Bấm vào SHALL xem được hôm nay và ngày mai, mỗi ngày cũng 2 buổi đó, kèm ghi nguồn BMKG.

#### Scenario: Trong buổi có mưa
- **WHEN** buổi có ít nhất 1 mốc dự báo mưa hoặc giông
- **THEN** buổi đó hiện theo mốc xấu nhất; số độ ở header là nhiệt độ cao nhất của buổi

#### Scenario: Buổi sáng đã qua
- **WHEN** xem lúc chiều tối, BMKG đã bỏ mốc buổi sáng, và trong ngày đã có người mở CRM trước đó
- **THEN** vẫn hiện buổi Sáng theo bản dự báo đầu tiên của ngày; không có bản đó thì chỉ hiện buổi Chiều

#### Scenario: Xem ngày mai
- **WHEN** bấm tab Ngày mai
- **THEN** 2 buổi Sáng, Chiều đổi theo ngày mai

#### Scenario: Hôm nay hết mốc dự báo
- **WHEN** không còn mốc nào của hôm nay trong cả 2 buổi
- **THEN** header hiện 2 buổi của ngày mai kèm chữ "Ngày mai"; bảng mở sẵn ở Ngày mai, tab Hôm nay không hiện

#### Scenario: Mô tả lạ
- **WHEN** BMKG trả mô tả chưa nhận diện được
- **THEN** hiện nguyên mô tả của BMKG

### Requirement: Lỗi thời tiết không ảnh hưởng CRM
Lỗi hoặc chậm từ BMKG SHALL NOT chặn hay làm lỗi trang nào.

#### Scenario: BMKG không phản hồi
- **WHEN** BMKG lỗi hoặc trả dữ liệu sai dạng
- **THEN** header không hiện nút thời tiết, phần còn lại dùng bình thường
