## ADDED Requirements

### Requirement: Chỉ hiện số
Các ô số liệu SHALL chỉ hiện số, SHALL NOT kèm tỉ lệ trên tổng số lịch hay Doanh thu (bỏ 26/12).

#### Scenario: 10 trên 40 khách mua
- **WHEN** bộ lọc có 40 lịch, 10 lịch đã bán thẻ, đều là khách mới
- **THEN** ô Khách mua hiện "10"

### Requirement: Khách mua và Trung bình đơn
Ô Khách mua SHALL đếm lịch của khách mới đã bán thẻ còn hiệu lực. Ô Trung bình đơn SHALL bằng Doanh thu chia mọi lịch đã bán thẻ (cả khách cũ); chưa ai mua thì hiện "—".

#### Scenario: 2 khách mua
- **WHEN** 1 lịch khách mới và 1 lịch khách cũ đã bán thẻ, tổng giá trị 5.500.000
- **THEN** Khách mua hiện 1, Trung bình đơn hiện Rp 2.750.000

### Requirement: Hai hàng ô số
Trang SHALL có 12 ô, xếp 2 hàng 6 ô khi vùng nội dung rộng từ 840px; hẹp hơn thì 3 ô, điện thoại 2 ô mỗi hàng.

#### Scenario: Màn 14 inch
- **WHEN** mở trang trên cửa sổ rộng 1440px
- **THEN** 12 ô nằm trên 2 hàng

### Requirement: Tách khách mới và khách cũ
Các ô đếm khách ở hàng 2 SHALL chỉ tính lịch của khách mới. Ô Khách cũ SHALL hiện doanh thu, số lịch và số đến của khách cũ, màu cam. Khách mới, khách cũ SHALL cùng cách phân loại với chấm màu ở cột tên.

#### Scenario: 2 lịch khách mới, 1 lịch khách cũ đã đến
- **WHEN** bộ lọc có 3 lịch này
- **THEN** Lịch hẹn khách mới hiện 2, ô Khách cũ hiện Lịch hẹn 1, Đã đến 1

### Requirement: Upsale và Công nợ
Ô Upsale SHALL bằng tổng giá dịch vụ bán thêm chưa hoàn của các thẻ ở lịch đang lọc; thẻ đã hoàn thì không tính. Ô Công nợ SHALL bằng tổng công nợ dương.

#### Scenario: Có bán thêm
- **WHEN** thẻ 3.500.000 gồm dịch vụ bán thêm 1.000.000, đã thu 2.500.000
- **THEN** Doanh thu hiện 3.500.000, Upsale 1.000.000, Thực thu 2.500.000, Công nợ 1.000.000

### Requirement: So với kỳ liền trước
Khi có lọc ngày, các ô trừ Chưa đến và Khách cũ SHALL hiện mức tăng, giảm so với kỳ liền trước cùng số ngày, cùng các bộ lọc khác. Khách huỷ, Khách đổi lịch, Công nợ tăng SHALL hiện màu đỏ.

#### Scenario: Xem hôm nay
- **WHEN** lọc 25/12, có 12 lịch khách mới, ngày 24/12 có 10 lịch
- **THEN** ô Lịch hẹn khách mới hiện tăng 20%, không có dòng ghi chú dưới các ô

#### Scenario: Tất cả ngày
- **WHEN** không lọc ngày
- **THEN** không hiện so sánh

### Requirement: Tiền viết gọn
Ô số tiền SHALL tự viết gọn theo ngôn ngữ đang dùng khi không đủ rộng, và giữ số đầy đủ ở chú thích rê chuột.

#### Scenario: Điện thoại
- **WHEN** xem 125.350.000 trên điện thoại, giao diện tiếng Việt
- **THEN** ô hiện "Rp 125,35 Tr"
