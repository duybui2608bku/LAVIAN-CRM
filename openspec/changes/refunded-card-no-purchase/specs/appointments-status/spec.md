# appointments-status

## MODIFIED Requirements

### Requirement: Hiện Đã mua
Lịch có `visit_status` = arrived và có thẻ chưa huỷ, chưa hoàn hết tiền (`isSoldCard`) SHALL hiện là Đã mua ở mọi bảng, bộ lọc và hồ sơ 360° (`shownVisitStatus`). Đã mua không lưu DB, không chọn tay, vẫn tính là khách đã đến trong mọi số liệu; lọc Đã đến SHALL gồm cả Đã mua. Đang thực hiện và Đã thực hiện giữ nguyên dù có thẻ.

#### Scenario: Bán thẻ rồi huỷ thẻ
- **WHEN** lịch Đã đến được bán thẻ
- **THEN** trạng thái hiện Đã mua; huỷ thẻ thì hiện lại Đã đến

#### Scenario: Hoàn tiền thẻ
- **WHEN** quản trị viên duyệt hoàn hết số đã thu (gồm cọc)
- **THEN** lịch hiện lại Đã đến; hoàn một phần thì vẫn hiện Đã mua

## ADDED Requirements

### Requirement: Đã đến không mua
Đã đến không mua SHALL cần lý do, và SHALL NOT chọn được khi lịch còn thẻ chưa huỷ, chưa hoàn hết tiền.

#### Scenario: Mua rồi không làm được
- **WHEN** thẻ của lịch đã hoàn hết tiền
- **THEN** Sales đổi được lịch sang Đã đến không mua

#### Scenario: Chưa ghi hoàn tiền
- **WHEN** thẻ còn tiền đã thu, chọn Đã đến không mua
- **THEN** bị chặn với lỗi `noPurchaseHasCard`
