## MODIFIED Requirements

### Requirement: Lịch sử upsale cá nhân
Người có `cards.edit` hoặc `tour.upsell` SHALL xem được trang `/upsells` ("Lịch sử tour & upsale") liệt kê theo tháng:
DV upsale mà mình là người bán hoặc Sales chia tour, và tour thật mình là Master. Admin thấy tất cả.
Mỗi dòng có tag Loại để phân biệt Tour / Upsale.

#### Scenario: Master xem lịch sử
- **WHEN** Master A mở `/upsells` tháng 12/2026
- **THEN** thấy các tour A đã nhận trong tháng (tag "Tour", cột Công) và DV A bán thêm (tag "Upsale", cột Giá), mới nhất trên cùng

#### Scenario: Sales xem lịch sử
- **WHEN** Sales B mở `/upsells`
- **THEN** chỉ thấy dòng Upsale (B bán thêm hoặc được chia tour) — Sales không làm tour

#### Scenario: Lọc theo loại
- **WHEN** chọn bộ lọc Loại = Tour
- **THEN** bảng chỉ còn dòng Tour; thẻ số vẫn tính theo dòng đang hiện
