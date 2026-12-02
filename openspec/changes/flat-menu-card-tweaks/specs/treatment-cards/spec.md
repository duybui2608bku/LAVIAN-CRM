## ADDED Requirements

### Requirement: Menu sidebar phẳng
Sidebar desktop SHALL hiện mọi trang được phép thành mục ngang hàng trong nhóm, không có menu con thu/mở.

#### Scenario: Nhóm Khách hàng
- **WHEN** user có `customers.view` mở app trên desktop
- **THEN** nhóm Vận hành có ngay các mục Khách hàng, Quản lý khách hàng, Quản lý đặt lịch, Báo cáo SMAX — không phải bấm mở "Khách hàng"

### Requirement: Mở drawer thẻ bằng icon
Bảng `/cards` SHALL KHÔNG mở drawer khi bấm dòng; ô Mã thẻ có icon mở drawer, chỉ hiện khi hover dòng (thiết bị cảm ứng luôn hiện).

#### Scenario: Bấm icon
- **WHEN** user hover dòng thẻ và bấm icon ở ô Mã thẻ
- **THEN** drawer thẻ đó mở

### Requirement: Nhớ lựa chọn gửi Purchase
Checkbox "Gửi Purchase lên Meta" ở drawer bán thẻ / thêm DV SHALL nhớ lựa chọn gần nhất trên máy (localStorage).

#### Scenario: Bỏ tích rồi mở lại
- **WHEN** user bỏ tích, đóng drawer, mở lại (kể cả tải lại trang)
- **THEN** checkbox vẫn bỏ tích

### Requirement: Voucher ở khối Giá trị thẻ
Thẻ có voucher SHALL hiện Tổng DV và dòng "Voucher CODE − số tiền" ngay trên Giá trị thẻ trong drawer thẻ.

#### Scenario: Thẻ có voucher
- **WHEN** mở drawer thẻ có `voucher_amount` = 500.000, tổng DV 12.000.000
- **THEN** khối tiền hiện Tổng DV 12.000.000 · Voucher LVxxxxxx − 500.000 · Giá trị thẻ 11.500.000

#### Scenario: Thẻ không voucher
- **WHEN** thẻ có `voucher_amount` = 0
- **THEN** khối tiền như cũ (Giá trị · Đã thu · Công nợ)
