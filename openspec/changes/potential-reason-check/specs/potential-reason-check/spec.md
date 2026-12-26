## ADDED Requirements

### Requirement: Quyền xem lý do chưa đặt lịch
Hệ thống SHALL chỉ cho người có quyền `telesales.view` xem trang và chạy phân tích; RLS SHALL áp cùng khoá quyền.

#### Scenario: Telesales mở trang
- **WHEN** Telesales mở Quản lý khách hàng, hoặc gõ thẳng `/customers/potential/analysis`
- **THEN** không thấy tab; gõ thẳng thì bị đưa về trang chủ

### Requirement: Một lý do chính cho mỗi khách
Hệ thống SHALL đọc 40 tin gần nhất ở mọi kênh của khách Tiềm năng / Cân nhắc và xếp mỗi khách vào đúng một lý do, kèm giải thích và tin nhắn làm bằng chứng:
- **Cần đặt lịch ngay**: khách muốn đặt mà chưa có lịch.
- **Do Lavian**: chưa trả lời khách; chưa mời khách chọn ngày.
- **Do khách**: giá; ở xa; chưa sắp được thời gian; còn cân nhắc; lo ngại; chọn nơi khác; đã huỷ hoặc dời; không phù hợp.
- **Chưa rõ**: khách ngừng trả lời; chưa đủ thông tin; chưa nhắn tin nào.

#### Scenario: Khách chê giá
- **WHEN** khách nói "mahal kak, nanti dulu ya"
- **THEN** lý do là giá, nhóm Do khách, trích đúng tin đó

#### Scenario: Lavian đã trả lời
- **WHEN** AI nói Lavian chưa trả lời nhưng tin cuối là của Lavian
- **THEN** lý do là khách ngừng trả lời

#### Scenario: Không có căn cứ
- **WHEN** AI xếp lý do thuộc về khách mà không chỉ ra tin nào của khách
- **THEN** lý do là chưa đủ thông tin

#### Scenario: Ngày khách chốt đã qua
- **WHEN** AI xếp "Cần Booking ngay" nhưng ngày khách chốt trước hôm nay (UTC+7)
- **THEN** lý do là đã huỷ, dời hoặc qua ngày, chưa hẹn lại; nhóm Do khách

#### Scenario: Khách chưa từng nhắn
- **WHEN** khách không có tin nhắn nào trên SMAX
- **THEN** nhóm Chưa rõ, không gọi AI

### Requirement: Bỏ khách đã có lịch hẹn
Danh sách và lượt phân tích SHALL bỏ khách có lịch hẹn CRM chưa huỷ, chưa xoá, kể cả lịch đã qua ngày còn Chưa đến.

#### Scenario: Khách có lịch
- **WHEN** khách Cân nhắc còn lịch hẹn Chưa đến
- **THEN** khách không hiện trong tab, không tính vào số đếm, không gửi AI

#### Scenario: Lịch đã huỷ
- **WHEN** mọi lịch hẹn của khách đều đã huỷ
- **THEN** khách vẫn hiện và được phân tích

#### Scenario: Có lịch sau lúc mở trang
- **WHEN** khách được tạo lịch sau khi leader mở trang, rồi leader bấm phân tích
- **THEN** khách không được gửi AI, màn hình báo tải lại trang

### Requirement: Phân tích lại
Nút phân tích SHALL chạy khách chưa có kết quả hoặc có kết quả cũ hơn 24 giờ, trong phạm vi đang lọc. Kết quả cũ SHALL vẫn hiện kèm giờ phân tích.

#### Scenario: Mở lại sau 3 ngày
- **WHEN** leader mở trang sau 3 ngày
- **THEN** vẫn thấy lý do lần trước, nút báo số khách cần phân tích lại

### Requirement: Mở hồ sơ khách 360° từ tên khách
Tên khách ở bảng và ở ngăn chi tiết SHALL bấm được để mở hồ sơ khách 360°; nút Trước / Tiếp SHALL đi theo danh sách đang lọc.

#### Scenario: Bấm tên khách
- **WHEN** người dùng bấm tên khách trong tab Lý do chưa đặt lịch
- **THEN** hồ sơ 360° của khách mở ra, bộ lọc và bảng phía sau giữ nguyên

### Requirement: Không đổi dữ liệu khách
Kết quả phân tích SHALL NOT đổi giai đoạn, tình trạng hay ngày liên hệ lại của khách, và SHALL NOT gửi tin cho khách.

#### Scenario: Phân tích xong
- **WHEN** AI xếp khách vào "Cần đặt lịch ngay"
- **THEN** khách vẫn ở giai đoạn cũ, chưa có lịch hẹn nào được tạo

### Requirement: Che thông tin trước khi gửi AI
Hệ thống SHALL che SĐT, email, link và dãy số từ 9 chữ số, và SHALL NOT gửi tên hay SĐT trong hồ sơ khách.

#### Scenario: Khách gửi SĐT trong chat
- **WHEN** tin nhắn có "0812-3456-7890"
- **THEN** AI chỉ nhận "[số]"
