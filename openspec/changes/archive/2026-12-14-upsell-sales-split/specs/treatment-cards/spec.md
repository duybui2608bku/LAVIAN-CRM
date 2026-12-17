## ADDED Requirements

### Requirement: Sales chia tour khi Master bán thêm
Khi Master (quyền `tour.upsell`, không `cards.edit`) bán thêm DV, hệ thống SHALL cho chọn tuỳ chọn 1 Sales chia tour, lưu ở `treatment_card_items.shared_sales_id`.

#### Scenario: Chọn Sales
- **WHEN** Master chọn Sales A ở ô "Sales chia tour" rồi lưu
- **THEN** các DV vừa thêm có `shared_sales_id` = A; dòng DV hiện "Upsale · <Master> · <A>"

#### Scenario: Chọn người không phải Sales
- **WHEN** gọi action / insert với `shared_sales_id` là user không thuộc bộ phận sales
- **THEN** server / RLS từ chối

### Requirement: Lịch sử upsale cá nhân
Người có `cards.edit` hoặc `tour.upsell` SHALL xem được trang `/upsells` liệt kê DV upsale mà mình là người bán hoặc Sales chia tour, theo tháng. Admin thấy tất cả.

#### Scenario: Sales xem lịch sử
- **WHEN** Sales A mở `/upsells`
- **THEN** thấy DV do A bán thêm và DV Master bán có A chia tour, kèm tổng tiền tháng
