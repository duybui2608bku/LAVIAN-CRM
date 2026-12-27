## ADDED Requirements

### Requirement: Chỉ hiện số
Các ô số liệu SHALL chỉ hiện số, SHALL NOT kèm tỉ lệ trên Tổng khách hàng hay Doanh thu (bỏ 26/12).

#### Scenario: 10 trên 40 khách mua
- **WHEN** bộ lọc có 40 lịch, 10 lịch đã bán thẻ
- **THEN** ô Khách mua hiện "10"

### Requirement: Khách mua và Trung bình đơn
Ô Khách mua SHALL đếm lịch đã bán thẻ còn hiệu lực. Ô Trung bình đơn SHALL bằng Doanh thu chia Khách mua; chưa ai mua thì hiện "—".

#### Scenario: 2 khách mua
- **WHEN** 2 lịch đã bán thẻ, tổng giá trị 5.500.000
- **THEN** Khách mua hiện 2, Trung bình đơn hiện Rp 2.750.000

### Requirement: Một hàng ô số
Trang SHALL có 8 ô, xếp 1 hàng khi vùng nội dung rộng từ 840px; hẹp hơn thì 4 ô, điện thoại 2 ô mỗi hàng.

#### Scenario: Màn 14 inch
- **WHEN** mở trang trên cửa sổ rộng 1440px
- **THEN** 8 ô nằm trên 1 hàng

### Requirement: Chỉ số phụ Upsale và Phải thu
Ô Doanh thu (giá trị thẻ bán ở các lịch đang lọc) SHALL kèm Upsale = tổng giá dịch vụ bán thêm chưa hoàn của các thẻ đó; thẻ đã hoàn thì không tính. Ô Tổng thực thu SHALL kèm Phải thu = tổng công nợ dương. Chỉ số phụ SHALL hiện cả khi không lọc ngày.

#### Scenario: Có bán thêm
- **WHEN** thẻ 3.500.000 gồm dịch vụ bán thêm 1.000.000, đã thu 2.500.000
- **THEN** Doanh thu hiện 3.500.000, Upsale 1.000.000; Tổng thực thu hiện 2.500.000, Phải thu 1.000.000

### Requirement: So với kỳ liền trước
Khi có lọc ngày, các ô trừ Chưa đến SHALL hiện mức tăng, giảm so với kỳ liền trước cùng số ngày, cùng các bộ lọc khác. Hủy / Đổi lịch tăng SHALL hiện màu đỏ. Chỉ số phụ SHALL NOT có mũi tên riêng.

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
