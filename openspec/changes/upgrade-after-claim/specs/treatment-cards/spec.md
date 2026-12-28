## MODIFIED Requirements

### Requirement: Đổi dịch vụ và giá sau khi bán
Người có quyền `cards.edit` SHALL đổi được dịch vụ và giá của một dòng thẻ còn hiệu lực khi chưa Master nào nhận tour của dòng đó. Khi đã có Master nhận tour nhưng chưa tour nào được xác nhận, hệ thống SHALL chỉ cho đổi sang dịch vụ khác với giá cao hơn giá cũ. Khi có tour đã xác nhận, hệ thống SHALL chặn. Dịch vụ mới SHALL cùng nhóm và cùng loại với dịch vụ cũ. Tour của dòng SHALL đổi dịch vụ theo và giữ nguyên ngày, Master. Thao tác SHALL giữ nguyên cờ bán thêm và người bán, SHALL ghi nhật ký, SHALL NOT gửi sự kiện mua lên Meta.

#### Scenario: Nâng cấp khi Master đã nhận tour
- **WHEN** Sales đổi Hairstroke 6D Mix 3.000.000 thành Hairstroke 9D 4.000.000, tour đã có Master, chưa xác nhận
- **THEN** thẻ và tour thành Hairstroke 9D, Master giữ nguyên, Công nợ tăng 1.000.000

#### Scenario: Không phải nâng cấp
- **WHEN** tour đã có Master và Sales giữ nguyên dịch vụ, hoặc giá mới không cao hơn giá cũ
- **THEN** bị chặn với lỗi `item_upgrade_only`

#### Scenario: Tour đã xác nhận
- **WHEN** tour của dòng đã được xác nhận
- **THEN** nút bị khoá; gọi thẳng RPC thì bị chặn với lỗi `item_confirmed`

#### Scenario: Giảm giá dưới số đã thu
- **WHEN** thẻ 3.000.000 đã thu đủ, chưa Master nào nhận tour, giảm giá còn 2.000.000
- **THEN** bị chặn với lỗi `value_below_paid`

#### Scenario: Khách đã làm dịch vụ cũ
- **WHEN** tour đã tới ngày và người bán trả lời khách đã làm
- **THEN** không đổi được dịch vụ, màn hình hướng dẫn bán dịch vụ mới bằng thẻ khác
