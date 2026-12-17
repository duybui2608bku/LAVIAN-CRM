## ADDED Requirements

### Requirement: Dùng tiếp thẻ sheet
Người có `cards.edit` SHALL chuyển được một thẻ sheet chưa huỷ thành thẻ CRM. Sau khi chuyển, thẻ SHALL giữ nguyên mã, dịch vụ, khoản thu và ngày thu, và SHALL dùng được mọi thao tác của thẻ CRM.

#### Scenario: Khách cũ quay lại làm tiếp
- **WHEN** Sales mở thẻ sheet của khách và bấm "Dùng tiếp thẻ này"
- **THEN** thẻ tạo được tour, Master nhận được tour, và tổng đã thu của thẻ không đổi

#### Scenario: Bấm hai lần
- **WHEN** hai người bấm chuyển cùng một thẻ
- **THEN** thẻ chỉ được chuyển một lần, người sau không gặp lỗi và không đổi số tiền

### Requirement: Cọc không bị trừ hai lần
Khi chuyển thẻ sheet có khoản thu cọc, hệ thống SHALL bỏ phần cọc đó khỏi số cọc còn dùng được của khách.

#### Scenario: Khách có cọc 100.000 đã tính trong thẻ sheet
- **WHEN** thẻ sheet được chuyển và khách mua thêm thẻ mới
- **THEN** thẻ mới không trừ lại 100.000 đó

### Requirement: Cảnh báo trước khi bán thẻ trùng
Drawer bán thẻ SHALL cảnh báo khi khách có thẻ sheet chưa huỷ trong 60 ngày gần nhất, kèm đường mở thẻ đó. Người bán SHALL vẫn tiếp tục được nếu đúng là thẻ mới.

#### Scenario: Khách có thẻ sheet tuần trước
- **WHEN** Sales mở drawer bán thẻ cho khách này
- **THEN** thấy mã, ngày, tổng tiền thẻ sheet và nút mở thẻ, trước nút Bán thẻ

### Requirement: Thẻ sheet chưa chuyển là chỉ xem
DB SHALL chặn thêm, sửa và xoá dòng dịch vụ, khoản thu, tour của thẻ sheet chưa chuyển.

#### Scenario: Gọi thẳng RPC xoá dịch vụ
- **WHEN** người có `cards.edit` gọi xoá một dòng của thẻ sheet
- **THEN** DB báo `sheet_card_readonly`, dữ liệu giữ nguyên
