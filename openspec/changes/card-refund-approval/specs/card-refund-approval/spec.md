# card-refund-approval

## ADDED Requirements

### Requirement: Hoàn thẻ cần admin duyệt
Người có quyền `cards.edit` không phải admin SHALL chỉ gửi được yêu cầu hoàn (số tiền ≤ Đã thu, cách hoàn, lý do). Thẻ có yêu cầu SHALL ở trạng thái "Chờ duyệt hoàn" và chưa khoá. Chỉ admin SHALL hoàn thẻ (duyệt yêu cầu hoặc tự hoàn). Admin SHALL từ chối được yêu cầu. Mỗi thẻ SHALL có tối đa 1 yêu cầu đang chờ.

#### Scenario: Sales yêu cầu hoàn
- **WHEN** Sales bấm Hoàn thẻ, nhập 2.000.000, lý do và gửi
- **THEN** thẻ hiện "Chờ duyệt hoàn", chưa khoá, admin nhận thông báo; nút Hoàn thẻ của Sales ẩn

#### Scenario: Admin duyệt
- **WHEN** admin mở thẻ chờ duyệt, form điền sẵn 2.000.000, bấm Duyệt hoàn
- **THEN** thẻ hoàn như cũ (khoá, xoá tour dự kiến + Chờ nhận), người yêu cầu nhận thông báo

#### Scenario: Admin từ chối
- **WHEN** admin bấm Từ chối
- **THEN** yêu cầu bị xoá, thẻ về trạng thái cũ, người yêu cầu nhận thông báo

#### Scenario: Gọi thẳng RPC hoàn khi không phải admin
- **WHEN** Sales gọi `refund_treatment_card`
- **THEN** DB raise `forbidden`

### Requirement: Nút Huỷ thẻ chỉ hiện khi huỷ được
Nút Huỷ thẻ SHALL chỉ hiện khi người dùng là admin có `cards.delete`, thẻ còn hiệu lực, Σ thanh toán = 0 và không tour nào của thẻ có Master nhận.

#### Scenario: Thẻ đã thu tiền
- **WHEN** admin mở thẻ có thanh toán 1.000.000
- **THEN** không thấy nút Huỷ thẻ (chỉ Hoàn thẻ)
