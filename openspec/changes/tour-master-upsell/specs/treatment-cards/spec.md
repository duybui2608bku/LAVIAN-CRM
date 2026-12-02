## ADDED Requirements

### Requirement: Master mở thẻ từ trang Tour và bán thêm DV
Người có quyền `tour.upsell` SHALL mở được drawer thẻ liệu trình của tour gắn thẻ từ trang Tour và thêm DV upsale vào thẻ còn hiệu lực, nhưng SHALL NOT thu tiền, hoàn, huỷ thẻ hay xem khoản thu.

#### Scenario: Mở thẻ từ tour
- **WHEN** Master hover dòng tour gắn thẻ và bấm icon thẻ
- **THEN** drawer thẻ mở, hiện mã thẻ, DV, lộ trình tour; không hiện Đã thu / Công nợ / Thanh toán / Hoàn / Huỷ

#### Scenario: Bán thêm DV
- **WHEN** Master bấm Thêm dịch vụ và xác nhận
- **THEN** DV được thêm với `is_upsale = true`, `created_by` = Master; dòng DV hiện "Upsale · <tên Master>"

#### Scenario: Gọi thẳng API thu tiền
- **WHEN** Master gọi insert `treatment_card_payments` hoặc RPC hoàn thẻ
- **THEN** DB từ chối (RLS / kiểm quyền)
