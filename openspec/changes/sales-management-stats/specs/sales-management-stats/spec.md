## ADDED Requirements

### Requirement: Tỉ lệ
Ô Khách mua, Hủy / Đổi lịch, Chưa đến SHALL hiện tỉ lệ trên Tổng khách hàng, cạnh số và làm tròn; Tổng thực thu, Còn phải thu SHALL hiện tỉ lệ trên Giá trị dịch vụ. Mẫu số bằng 0 thì SHALL NOT hiện tỉ lệ. Ô Khách đã đến SHALL chỉ hiện số (tạm bỏ tỉ lệ 26/12).

#### Scenario: 10 trên 40 khách mua
- **WHEN** bộ lọc có 40 lịch, 10 lịch đã bán thẻ
- **THEN** ô Khách mua hiện "10 - 25%"

### Requirement: Khách mua và Trung bình đơn
Ô Khách mua SHALL đếm lịch đã bán thẻ còn hiệu lực. Ô Trung bình đơn SHALL bằng Giá trị dịch vụ chia Khách mua; chưa ai mua thì hiện "—".

#### Scenario: 2 khách mua
- **WHEN** 2 lịch đã bán thẻ, tổng giá trị 5.500.000
- **THEN** Khách mua hiện 2, Trung bình đơn hiện Rp 2.750.000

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
