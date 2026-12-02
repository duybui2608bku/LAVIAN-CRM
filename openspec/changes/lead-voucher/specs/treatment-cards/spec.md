# treatment-cards

## ADDED Requirements

### Requirement: Voucher lead-form dùng trong ngày
Tạo khách mới ở lead-form SHALL sinh 1 mã voucher riêng cho khách, chỉ dùng được trong ngày tạo (giờ UTC+7), hiện ngay trên lead-form. Khi bán thẻ cho đúng khách đó trong ngày, nhập mã SHALL giảm 500.000 IDR vào giá trị thẻ (tối đa bằng tổng DV). Mỗi mã chỉ dùng cho 1 thẻ chưa huỷ.

#### Scenario: Tạo khách ở lead-form
- **WHEN** Telesales bấm Submit tạo khách mới thành công
- **THEN** màn hình thành công hiện mã voucher, bấm để copy gửi khách

#### Scenario: Khách tới trong ngày mua thẻ
- **WHEN** Sales bán thẻ và áp dụng mã voucher của khách cùng ngày tạo mã
- **THEN** drawer hiện dòng "Voucher − 500.000", thẻ lưu `voucher_amount = 500.000`, Giá trị thẻ giảm tương ứng

#### Scenario: Mã quá ngày / sai khách / đã dùng
- **WHEN** Sales nhập mã tạo hôm trước, mã của khách khác, hoặc mã đã dùng cho thẻ khác chưa huỷ
- **THEN** báo lỗi tương ứng, không giảm giá
