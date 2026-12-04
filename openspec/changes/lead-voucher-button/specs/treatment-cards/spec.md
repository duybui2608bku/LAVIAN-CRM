# treatment-cards

## MODIFIED Requirements

### Requirement: Voucher lead-form dùng trong ngày
Lead-form SHALL KHÔNG tự sinh voucher khi tạo khách; Telesales bấm nút **Generate voucher** cho khách đã có trong CRM để sinh 1 mã riêng, chỉ dùng được trong ngày sinh (giờ UTC+7). Voucher SHALL hiện dạng thẻ e-voucher (ảnh PNG: số tiền, hạn dùng, mã vạch, mã chữ) copy được để gửi qua tin nhắn. Khi bán thẻ cho đúng khách đó trong ngày, nhập mã SHALL giảm 500.000 IDR vào giá trị thẻ (tối đa bằng tổng DV). Mỗi mã chỉ dùng cho 1 thẻ chưa huỷ; khách đã dùng voucher cho thẻ chưa huỷ không được sinh mã mới.

#### Scenario: Tạo khách ở lead-form
- **WHEN** Telesales bấm Submit tạo khách mới thành công
- **THEN** khách chưa có voucher; màn hình thành công có nút Generate voucher

#### Scenario: Bấm Generate voucher
- **WHEN** Telesales bấm Generate voucher cho khách chưa có mã hôm nay
- **THEN** sinh mã, mở thẻ e-voucher; bấm Copy image để dán vào tin nhắn SMAX

#### Scenario: Đã có mã hôm nay
- **WHEN** mở lại khách đã sinh mã trong hôm nay
- **THEN** nút hiện mã, bấm mở lại đúng thẻ cũ (không sinh mã mới)

#### Scenario: Khách đã dùng voucher
- **WHEN** khách đã có thẻ chưa huỷ dùng voucher
- **THEN** báo lỗi, không sinh mã mới

#### Scenario: Khách tới trong ngày mua thẻ
- **WHEN** Sales bán thẻ và áp dụng mã voucher của khách cùng ngày sinh mã
- **THEN** drawer hiện dòng "Voucher − 500.000", thẻ lưu `voucher_amount = 500.000`, Giá trị thẻ giảm tương ứng
