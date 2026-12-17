# kpi-definitions Specification

## Purpose

Định nghĩa số liệu dùng chung cho Báo cáo, Báo cáo Telesales, Khách hàng, Đặt lịch và Quản lý bán hàng. Nguồn duy nhất là `lib/kpi.ts`; đổi định nghĩa thì sửa ở đó. Ngày tính theo UTC+7.

## Requirements

### Requirement: Đặt lịch và Đã đến
Đặt lịch SHALL đếm lịch có ngày tạo trong kỳ. Đã đến SHALL đếm lịch có ngày hẹn trong kỳ và khách đã đến.

#### Scenario: Đặt tháng trước, đến tháng này
- **WHEN** lịch tạo 28/11, khách đến 02/12
- **THEN** tính Đặt lịch của tháng 11 và Đã đến của tháng 12

### Requirement: Mua và tỉ lệ chốt
Mua SHALL đếm thẻ chưa huỷ tạo trong kỳ. Tỉ lệ chốt SHALL bằng Mua chia Đã đến; vì đếm theo sự kiện nên kỳ ngắn có thể vượt 100%.

#### Scenario: Không ai đến
- **WHEN** kỳ không có khách đến
- **THEN** tỉ lệ hiện gạch ngang, không chia cho 0

### Requirement: Data theo nguồn đang chọn
Data SHALL đếm khách tạo trong kỳ theo nguồn đang chọn (CRM hoặc sheet cũ), và SHALL NOT tự cộng nguồn khác.

#### Scenario: Tắt dữ liệu sheet cũ
- **WHEN** kỳ có 227 khách CRM và 39 khách sheet, đang tắt sheet cũ
- **THEN** Data hiện 227

### Requirement: Huỷ và Đổi lịch
Huỷ và Đổi lịch SHALL đọc từ `visit_status`, không đọc từ `booking_confirm`.

#### Scenario: Lịch huỷ đã từng xác nhận
- **WHEN** lịch có `booking_confirm` = confirmed và `visit_status` = cancelled
- **THEN** đếm vào Huỷ, không đếm Đã xác nhận

### Requirement: Đặt cọc
Đặt cọc SHALL đếm khách có tiền cọc lớn hơn 0.

#### Scenario: Cọc bằng 0
- **WHEN** khách có `deposit_amount` = 0
- **THEN** không đếm là đặt cọc

### Requirement: Ngày theo giờ phòng khám
Mọi phép gom ngày SHALL dùng UTC+7, kể cả khi máy chủ hoặc trình duyệt ở múi giờ khác.

#### Scenario: Gần nửa đêm
- **WHEN** lịch tạo lúc 17:30 UTC ngày 01/12
- **THEN** tính vào ngày 02/12
