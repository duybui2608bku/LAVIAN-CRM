# treatment-cards

## MODIFIED Requirements

### Requirement: Voucher lead-form dùng trong ngày
Mọi Telesales (bộ phận `telesales` / `telesales_leader`, đang làm việc) SHALL được bấm **Generate voucher** ở lead-form cho khách đã có trong CRM. Mỗi khách SHALL chỉ có 1 mã: đã có mã thì trả mã cũ, không sinh mã mới. Bán thẻ cho đúng khách đó và nhập mã SHALL giảm **500.000 IDR** nếu dùng trong ngày phát mã (giờ UTC+7), **300.000 IDR (tiền xe)** nếu dùng sau ngày phát — không hết hạn (tối đa bằng tổng DV). Mỗi mã chỉ dùng cho 1 thẻ chưa huỷ.

#### Scenario: Telesales thường tạo voucher
- **WHEN** Telesales (không phải Leader) bấm Generate voucher cho khách chưa có mã
- **THEN** sinh mã, mở thẻ e-voucher 500.000 "Today only"

#### Scenario: Khách không tới trong ngày phát
- **WHEN** mở lead-form khách có mã phát từ hôm trước, chưa dùng
- **THEN** nút hiện mã cũ; thẻ e-voucher hiện 300.000 "Transport allowance · Valid any time"

#### Scenario: Bán thẻ sau ngày phát
- **WHEN** Sales áp dụng mã phát từ hôm trước
- **THEN** thẻ lưu `voucher_amount = 300.000`, Giá trị thẻ giảm tương ứng

#### Scenario: Bán thẻ trong ngày phát
- **WHEN** Sales áp dụng mã phát hôm nay
- **THEN** thẻ lưu `voucher_amount = 500.000`

#### Scenario: Khách đã dùng voucher
- **WHEN** mã đã dùng cho thẻ chưa huỷ
- **THEN** áp dụng báo lỗi "đã dùng"
