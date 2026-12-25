## ADDED Requirements

### Requirement: Thời tiết chi nhánh trên header
Header SHALL hiện thời tiết hiện tại của phường có chi nhánh cho mọi người đã đăng nhập; bấm vào SHALL xem được hôm nay và ngày mai theo giờ UTC+7, kèm ghi nguồn BMKG.

#### Scenario: Ngày có mưa
- **WHEN** ngày đang xem còn mốc dự báo mưa hoặc giông
- **THEN** bảng ghi giờ của mốc mưa đầu tiên

#### Scenario: Xem ngày mai
- **WHEN** bấm tab Ngày mai
- **THEN** cảnh động, nhiệt độ và các mốc 3 giờ đổi theo ngày mai; cảnh lấy thời tiết xấu nhất trong khoảng 08:00–20:00

#### Scenario: Hôm nay hết mốc dự báo
- **WHEN** gần nửa đêm, BMKG không còn mốc nào của hôm nay
- **THEN** bảng mở sẵn ở Ngày mai, tab Hôm nay không hiện

#### Scenario: Mô tả lạ
- **WHEN** BMKG trả mô tả chưa nhận diện được
- **THEN** hiện nguyên mô tả của BMKG

### Requirement: Lỗi thời tiết không ảnh hưởng CRM
Lỗi hoặc chậm từ BMKG SHALL NOT chặn hay làm lỗi trang nào.

#### Scenario: BMKG không phản hồi
- **WHEN** BMKG lỗi hoặc trả dữ liệu sai dạng
- **THEN** header không hiện nút thời tiết, phần còn lại dùng bình thường
