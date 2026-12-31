## ADDED Requirements

### Requirement: Đánh giá theo Master
Báo cáo Master SHALL đếm khách đánh giá từng Master theo ngày gửi: Tốt 4–5 sao, Trung tính 3 sao, Xấu 1–2 sao. Mỗi khách SHALL tính một lần cho mỗi Master, lấy lần mới nhất trong kỳ; lượt gửi qua link chung tính là một khách.

#### Scenario: Khách đánh giá hai lần
- **WHEN** một khách chấm Master A 1 sao rồi lần sau chấm 5 sao trong cùng kỳ
- **THEN** Master A có 1 khách Tốt, 0 khách Xấu

### Requirement: Master Leader chỉ xem số tổng
Hệ thống SHALL chỉ trả số khách theo từng mức cho Master Leader, không trả góp ý hay từng đánh giá.

#### Scenario: Master Leader mở báo cáo
- **WHEN** Master Leader mở Báo cáo Master
- **THEN** thấy số khách và tỉ lệ của từng Master, vẫn không mở được trang Đánh giá

### Requirement: Quản trị viên xem từng đánh giá từ bảng Master
Quản trị viên bấm số khách ở cột đánh giá SHALL mở cửa sổ liệt kê đúng những đánh giá đã đếm vào số đó: tên, SĐT khách, số sao, góp ý, lúc gửi.

#### Scenario: Bấm "2 khách" ở cột Tốt
- **WHEN** quản trị viên bấm số 2 khách Tốt của một Master
- **THEN** cửa sổ hiện 2 đánh giá 4–5 sao của Master đó

#### Scenario: Gửi từ link chung
- **WHEN** đánh giá không gắn lịch hẹn
- **THEN** hiện "Khách ẩn danh", không có SĐT
