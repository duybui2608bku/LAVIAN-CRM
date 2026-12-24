## ADDED Requirements

### Requirement: Lịch nghỉ hiện ngày lễ
Lịch nghỉ SHALL đánh dấu ngày lễ và ngày nghỉ chung của Indonesia, kèm tên lễ theo ngôn ngữ đang dùng. Ngày lễ không ảnh hưởng cách đếm ngày nghỉ và luật duyệt đơn.

#### Scenario: Ngày lễ trên lưới tháng
- **WHEN** mở tháng 08/2027 trên máy tính
- **THEN** ô ngày 17 có số màu đỏ và chữ "Quốc khánh Indonesia"

#### Scenario: Ngày nghỉ chung
- **WHEN** chọn ngày 09/03/2027
- **THEN** panel ghi "Nghỉ chung · Tết Idul Fitri"

#### Scenario: Điện thoại
- **WHEN** mở lịch trên điện thoại
- **THEN** ngày lễ có số màu đỏ, bấm vào thì tên lễ hiện ở panel bên dưới
