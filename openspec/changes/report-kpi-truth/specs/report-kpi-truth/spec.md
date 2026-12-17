## ADDED Requirements

### Requirement: Phễu theo đúng đường đi của khách
Báo cáo SHALL hiện phễu Tin nhắn → Data → Đặt lịch → Đã đến → Mua, và tỉ lệ chốt bằng Mua chia Đã đến. Đặt cọc SHALL hiện riêng, không nằm trong phễu.

#### Scenario: Khách đặt lịch không cọc
- **WHEN** trong kỳ có 100 lịch mới và 20 khách đặt cọc
- **THEN** bước Đặt lịch so với Data, không so với Đặt cọc

#### Scenario: Chưa có khách đến
- **WHEN** kỳ chưa có khách đến
- **THEN** tỉ lệ chốt hiện "—", không hiện 0% hay lỗi

### Requirement: Một chỉ số một con số
Với cùng kỳ và cùng nguồn dữ liệu, mọi trang SHALL cho cùng số Data, Đặt lịch, Đã đến và Doanh thu.

#### Scenario: So hai trang
- **WHEN** người dùng mở tháng 11, nguồn CRM, ở Khách hàng và Báo cáo
- **THEN** số Data bằng nhau

### Requirement: Nói rõ khi dữ liệu bị ẩn
Khi nguồn đang chọn bỏ qua dữ liệu sheet có trong kỳ, báo cáo SHALL thông báo số bản ghi bị bỏ qua và SHALL cho chuyển nguồn ngay tại đó. Báo cáo Telesales SHALL có cùng lựa chọn nguồn.

#### Scenario: Tháng 11 chỉ xem CRM
- **WHEN** doanh thu CRM của kỳ là 0 nhưng thẻ sheet có tiền thu
- **THEN** có thông báo về tiền thu ở dữ liệu sheet kèm nút chuyển nguồn

### Requirement: Một nguồn hỏng không kéo sập trang
Mỗi dịch vụ ngoài SHALL có giới hạn thời gian chờ và SHALL báo lỗi riêng. Phần không phụ thuộc dịch vụ lỗi SHALL vẫn hiện. Marketing SHALL từ chối khoảng dài hơn 92 ngày.

#### Scenario: Facebook hết hạn token
- **WHEN** Facebook trả lỗi
- **THEN** phễu SMAX tổng vẫn hiện, cột chiến dịch trống kèm lý do

#### Scenario: SMAX không phản hồi
- **WHEN** SMAX không trả lời sau 15 giây
- **THEN** trang hiện lỗi SMAX và các phần còn lại

### Requirement: Sự kiện Meta theo dõi được
Mỗi sự kiện gửi Meta SHALL có một bản ghi trạng thái và SHALL NOT gửi lại khi đã gửi thành công. Admin SHALL thấy số sự kiện lỗi và gửi lại được. Bản ghi SHALL NOT chứa SĐT hoặc tên khách.

#### Scenario: Đổi trạng thái đến nhiều lần
- **WHEN** lịch đổi Đã đến → Chưa đến → Đã đến
- **THEN** ShowUp chỉ gửi 1 lần

#### Scenario: Meta từ chối
- **WHEN** Meta trả lỗi 400
- **THEN** bản ghi là lỗi kèm lý do, admin thấy ở trang Marketing

### Requirement: Khách tạo tay cũng là Lead
Khách mới tạo trong CRM có SĐT và đạt cùng điều kiện Lead của lead-form SHALL gửi sự kiện Lead.

#### Scenario: Telesales tạo khách ở trang Khách hàng
- **WHEN** khách có SĐT, nguồn Instagram
- **THEN** có 1 sự kiện Lead

### Requirement: Cảnh báo token sắp hết hạn
Admin SHALL thấy cảnh báo khi token của một dịch vụ còn từ 5 ngày trở xuống hoặc đã hết hạn. Token SHALL NOT được gửi về trình duyệt.

#### Scenario: Token SMAX còn 4 ngày
- **WHEN** admin mở Marketing
- **THEN** thấy "SMAX còn 4 ngày" và nơi cần cập nhật

### Requirement: ROAS cùng đơn vị tiền
Khi chi tiêu quảng cáo khác tiền với doanh thu, báo cáo SHALL quy đổi trước khi chia và SHALL ghi tỷ giá đã dùng.

#### Scenario: Tài khoản quảng cáo tính bằng VND
- **WHEN** chi tiêu là VND, doanh thu là IDR
- **THEN** ROAS hiện kèm chú thích tỷ giá
