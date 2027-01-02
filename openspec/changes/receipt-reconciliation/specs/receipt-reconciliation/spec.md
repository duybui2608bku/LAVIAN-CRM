## ADDED Requirements

### Requirement: Đối chiếu tiền thu
Dự kiến về SHALL bằng Thu sổ sách + Chờ đầu kỳ − Chờ cuối kỳ − Phí đã trừ; Chênh lệch SHALL bằng Thực nhận − Dự kiến về. Tiền cọc tính vào Chuyển khoản.

#### Scenario: Thiếu tiền
- **WHEN** mọi ngày có thu đã nhập và Thực nhận ít hơn Dự kiến về
- **THEN** trạng thái là Thiếu và được đếm vào số khoản cần kiểm tra

#### Scenario: Chưa nhập
- **WHEN** còn ngày có thu mà chưa nhập thực nhận
- **THEN** trạng thái báo số ngày chưa nhập, không báo Thiếu

#### Scenario: Tiền chờ từ kỳ trước
- **WHEN** lần nhập gần nhất trước kỳ còn tiền chờ về
- **THEN** số đó là Chờ đầu kỳ

### Requirement: Nhập thực nhận
Chỉ quản trị viên SHALL đọc và ghi thực nhận; mỗi ngày mỗi phương thức có 1 dòng.

#### Scenario: Bỏ số đã nhập
- **WHEN** quản trị viên xoá trống mọi ô của một phương thức rồi lưu
- **THEN** dòng đã nhập của ngày đó bị xoá và ngày trở lại là chưa nhập
