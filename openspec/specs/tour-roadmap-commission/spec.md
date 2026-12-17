# tour-roadmap-commission Specification

## Purpose

Tour là một buổi làm của Master, luôn sinh từ thẻ liệu trình. Luật ở `lib/tours.ts`, `lib/cards.ts` (`planRoadmap`, `journeyDue`), `lib/roadmap-sync.ts` và trigger trên bảng `tours`.

## Requirements

### Requirement: Tour gắn với thẻ
Tour mới SHALL thuộc một dòng dịch vụ của thẻ còn hiệu lực, cùng khách và cùng dịch vụ. Chỉ quản trị viên được đổi các liên kết này.

#### Scenario: Thẻ đã hoàn
- **WHEN** Master nhận tour của thẻ đã hoàn
- **THEN** bị chặn với lỗi `card_cancelled`

### Requirement: Vòng đời tour
Tour SHALL đi theo thứ tự Dự kiến → Chờ nhận → Đã nhận → Đã xác nhận. Master chỉ nhận tour trống và chỉ trả tour của mình; gán Master cho người khác và xác nhận là việc của quản trị viên. Tour đã xác nhận SHALL khoá với người khác.

#### Scenario: Nhận hộ
- **WHEN** Master A đặt Master B vào một tour trống
- **THEN** bị chặn với lỗi `tour_master_locked`

#### Scenario: Sửa tour đã xác nhận
- **WHEN** Master sửa ảnh của tour đã xác nhận
- **THEN** bị chặn

### Requirement: Loại tour quyết định công
Loại và số lần SHALL chỉ chọn lúc tạo tour; sau đó người không phải quản trị viên SHALL NOT đổi được.

#### Scenario: Đổi Dặm thành Làm mới
- **WHEN** Sales gọi thẳng DB đổi Loại của tour thật
- **THEN** bị chặn với lỗi `tour_master_locked`

### Requirement: Công Master
Công SHALL bằng giá dịch vụ trong thẻ (đã trừ phần voucher, `net_price`) nhân tỷ lệ: Làm mới 7%, Dặm 3% mỗi lần, Laser và Plasma 0%, Debt (dữ liệu cũ) 7%. Dịch vụ không tạo tour thì không có công.

#### Scenario: Dặm lần 2
- **WHEN** dịch vụ 5.000.000 không voucher, tour Dặm 2
- **THEN** công 150.000

### Requirement: Hoá đơn của tour
Giá dịch vụ là giá trọn gói: chỉ tour thật đầu tiên của mỗi dòng dịch vụ SHALL ghi hoá đơn; các tour sau để trống để tổng không bị nhân lên.

#### Scenario: Cộng tổng trang Tour
- **WHEN** một dịch vụ 5.000.000 có 3 tour
- **THEN** tổng hoá đơn cộng 5.000.000, không phải 15.000.000

### Requirement: Lộ trình dự kiến
Hệ thống SHALL tự sinh tour dự kiến cho mày và môi. Mày: sau Laser 20 ngày, sau Làm mới hoặc Dặm 45 ngày. Môi: mỗi bước 60 ngày. Mí chưa có lộ trình. Ngày sửa tay SHALL được giữ, các bước sau tính tiếp từ ngày đó.

#### Scenario: Làm xong Laser
- **WHEN** tour Laser mày ngày 01/12, còn buổi
- **THEN** bước kế dự kiến 21/12

#### Scenario: Thẻ bị huỷ
- **WHEN** thẻ bị huỷ hoặc hoàn
- **THEN** mọi tour dự kiến của thẻ bị xoá

### Requirement: Master của lịch hẹn
Khi Master nhận tour, lịch hẹn cùng khách cùng ngày SHALL lấy Master đó; trả tour thì gỡ ra, trừ lịch Đang thực hiện hoặc Đã thực hiện.

#### Scenario: Trả tour trước giờ làm
- **WHEN** Master trả tour, lịch còn Chưa đến
- **THEN** ô Master của lịch về trống

### Requirement: Hoa hồng người giới thiệu
Hoa hồng SHALL bằng 5% Đã thu của mọi thẻ CRM chưa huỷ (không tính thẻ nhập từ sheet) của khách được giới thiệu, cộng dồn toàn thời gian, trừ số đã chi. Khách đã có thẻ thì chỉ quản trị viên đổi được người giới thiệu.

#### Scenario: Hoàn tiền sau khi chi
- **WHEN** khách hoàn thẻ sau khi hoa hồng đã chi
- **THEN** số còn phải trả thành âm
