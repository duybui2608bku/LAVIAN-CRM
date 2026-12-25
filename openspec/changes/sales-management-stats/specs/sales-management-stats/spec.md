## ADDED Requirements

### Requirement: Tỉ lệ
Ô Khách đã đến, Hủy / Đổi lịch, Chưa đến SHALL hiện tỉ lệ trên Tổng khách hàng; Tổng thực thu, Còn phải thu SHALL hiện tỉ lệ trên Giá trị dịch vụ. Mẫu số bằng 0 thì SHALL NOT hiện tỉ lệ.

#### Scenario: 10 trên 40 khách đã đến
- **WHEN** bộ lọc có 40 lịch, 10 lịch đã đến
- **THEN** ô Khách đã đến hiện 10 và "25% của Tổng khách hàng"

### Requirement: So với kỳ liền trước
Khi có lọc ngày, các ô trừ Chưa đến SHALL hiện mức tăng, giảm so với kỳ liền trước cùng số ngày, cùng các bộ lọc khác. Hủy / Đổi lịch và Còn phải thu tăng SHALL hiện màu đỏ.

#### Scenario: Xem hôm nay
- **WHEN** lọc 25/12, có 12 lịch, ngày 24/12 có 10 lịch
- **THEN** ô Tổng khách hàng hiện tăng 20%, không có dòng ghi chú dưới các ô

#### Scenario: Tất cả ngày
- **WHEN** không lọc ngày
- **THEN** không hiện so sánh

### Requirement: Tiền viết gọn
Ô số tiền SHALL tự viết gọn theo ngôn ngữ đang dùng khi không đủ rộng, và giữ số đầy đủ ở chú thích rê chuột.

#### Scenario: Điện thoại
- **WHEN** xem 125.350.000 trên điện thoại, giao diện tiếng Việt
- **THEN** ô hiện "Rp 125,35 Tr"
