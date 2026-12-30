# customer-ratings

## ADDED Requirements

### Requirement: Đánh giá từ nguồn ngoài
Trang `/ratings` SHALL có một tab cho mỗi dòng của `review_sources`. Chỉ quản trị viên đọc và nhập được.

#### Scenario: Thêm nguồn mới
- **WHEN** `review_sources` có thêm một dòng
- **THEN** trang có thêm một tab, không phải sửa mã

### Requirement: Nhập Excel không nhân đôi
Nhập file SHALL khớp theo nguồn và tên người đánh giá (người trùng tên tính theo thứ tự từ cũ đến mới). Người đã có SHALL được cập nhật. Đánh giá không đổi số sao và nội dung SHALL giữ ngày cũ.

#### Scenario: Nhập lại cùng file
- **WHEN** nhập cùng một file hai lần
- **THEN** số đánh giá không tăng và không dịch lại

### Requirement: Tự dịch 3 ngôn ngữ
Đánh giá có chữ SHALL được dịch sang vi, en, id ngay sau khi nhập và lưu lại. Chưa dịch xong SHALL hiện bản gốc; mở lại trang thì dịch tiếp phần còn thiếu.

#### Scenario: Đổi ngôn ngữ
- **WHEN** quản trị viên chuyển CRM sang tiếng Anh
- **THEN** nội dung đánh giá hiện bản tiếng Anh, không gọi AI lại

### Requirement: Ẩn đánh giá không có nội dung
Bảng của nguồn ngoài SHALL chỉ hiện đánh giá có nội dung. Số lượt và điểm trung bình SHALL vẫn tính cả đánh giá chỉ chấm sao.

#### Scenario: Khách chỉ chấm sao
- **WHEN** một đánh giá Google Maps không có chữ
- **THEN** bảng không hiện đánh giá đó, điểm trung bình vẫn tính số sao của nó
