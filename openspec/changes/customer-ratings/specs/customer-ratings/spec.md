# customer-ratings

## ADDED Requirements

### Requirement: Khách đánh giá không cần đăng nhập
Trang `/review` SHALL mở được không cần đăng nhập. Khách SHALL chọn 1 Sales, 1 Master đang hoạt động và chấm 1–5 sao cho cả 3 mục (Sales; Chất lượng sản phẩm & thái độ Master; Trải nghiệm tại cơ sở) mới gửi được. Góp ý từng mục SHALL không bắt buộc, tối đa 500 ký tự.

#### Scenario: Gửi đủ
- **WHEN** khách chọn Sales, Master, chấm đủ 3 mục rồi bấm Gửi
- **THEN** lưu 1 dòng `ratings` kèm thời gian và hiện màn hình cảm ơn

#### Scenario: Chọn người trước
- **WHEN** khách chưa chọn Sales
- **THEN** mục Sales hiện câu nhắc chọn thay cho hàng sao; chọn xong thì hàng sao hiện ra tại đúng chỗ đó

#### Scenario: Còn thiếu
- **WHEN** khách bấm Gửi khi chưa chọn Master
- **THEN** mục Master báo thiếu ngay tại chỗ, trang cuộn tới đó, không gửi

#### Scenario: Gửi quá nhiều
- **WHEN** một mạng đã gửi 20 lượt trong 1 giờ
- **THEN** lượt tiếp theo bị từ chối với câu báo thử lại sau

### Requirement: Ngôn ngữ của trang đánh giá
Trang SHALL mặc định tiếng Indonesia, chỉ khác khi link có `?lang=en` hoặc `?lang=vi`, và không có ô chọn ngôn ngữ. SHALL không đổi ngôn ngữ CRM của người đang đăng nhập.

#### Scenario: Điện thoại đặt ngôn ngữ khác
- **WHEN** khách mở `/review` bằng trình duyệt đặt tiếng Anh
- **THEN** trang hiện tiếng Indonesia

### Requirement: Quản trị viên xem đánh giá
Trang `/ratings` SHALL chỉ quản trị viên mở được, cả ở menu lẫn RLS. SHALL lọc theo ngày gửi (UTC+7), Sales, Master, và hiện số lượt cùng điểm trung bình của từng mục theo bộ lọc.

#### Scenario: Lọc theo Sales
- **WHEN** quản trị viên chọn một Sales
- **THEN** bảng, số lượt và điểm trung bình chỉ tính đánh giá của Sales đó

#### Scenario: Nhân viên khác
- **WHEN** Sales gõ thẳng `/ratings`
- **THEN** bị đưa về trang chủ và không đọc được dòng nào qua API

### Requirement: Nhân viên lấy link gửi khách
Menu tài khoản SHALL có "Link đánh giá" cho mọi nhân viên: thiết bị cảm ứng mở bảng chia sẻ của máy, còn lại copy link.

#### Scenario: Gửi từ điện thoại
- **WHEN** Sales bấm "Link đánh giá" trên điện thoại
- **THEN** bảng chia sẻ mở ra với link `/review`
