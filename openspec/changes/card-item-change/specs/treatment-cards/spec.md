## ADDED Requirements

### Requirement: Đổi dịch vụ và giá sau khi bán
Người có quyền `cards.edit` SHALL đổi được dịch vụ và giá của một dòng thẻ còn hiệu lực, đến khi có Master nhận tour của dòng đó. Dịch vụ mới SHALL cùng nhóm và cùng loại với dịch vụ cũ. Tour chưa có Master của dòng SHALL đổi dịch vụ theo và giữ nguyên ngày. Thao tác SHALL giữ nguyên cờ bán thêm và người bán, SHALL ghi nhật ký, SHALL NOT gửi sự kiện mua lên Meta.

#### Scenario: Nâng cấp kỹ thuật
- **WHEN** Sales đổi Ombre 3.000.000 thành Micro Hairstroke 5.500.000, tour chưa Master nào nhận
- **THEN** Giá trị và Công nợ tính lại, tour cùng ngày thành Micro Hairstroke, lịch sử thẻ ghi dịch vụ và giá cũ, mới

#### Scenario: Master đã nhận tour
- **WHEN** tour của dòng đã có Master
- **THEN** nút bị khoá; gọi thẳng RPC thì bị chặn với lỗi `item_claimed`

#### Scenario: Giảm giá dưới số đã thu
- **WHEN** thẻ 3.000.000 đã thu đủ, giảm giá còn 2.000.000
- **THEN** bị chặn với lỗi `value_below_paid`

#### Scenario: Khách đã làm dịch vụ cũ
- **WHEN** tour đã tới ngày và người bán trả lời khách đã làm
- **THEN** không đổi được dịch vụ, màn hình hướng dẫn Master nhận tour
