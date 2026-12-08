## ADDED Requirements

### Requirement: Nhân viên tạo và huỷ đơn nghỉ phép
Mọi user đang hoạt động SHALL tạo được đơn nghỉ (loại, khoảng ngày, buổi, lý do) và huỷ đơn của mình khi đơn còn Chờ duyệt.

#### Scenario: Tạo đơn hợp lệ
- **WHEN** user tạo đơn từ 10/12 đến 12/12, cả ngày, có lý do
- **THEN** đơn lưu với trạng thái Chờ duyệt, 3 ngày, admin nhận thông báo

#### Scenario: Trùng ngày
- **WHEN** user đã có đơn chờ/đã duyệt 10/12–12/12 và tạo đơn 12/12–13/12
- **THEN** hệ thống từ chối với thông báo trùng ngày

#### Scenario: Nửa ngày nhiều ngày
- **WHEN** user chọn buổi sáng cho khoảng 10/12–11/12
- **THEN** form báo nửa ngày chỉ áp dụng cho 1 ngày

### Requirement: Admin duyệt đơn
Admin SHALL duyệt hoặc từ chối đơn Chờ duyệt (kèm ghi chú tuỳ chọn) và huỷ đơn đã duyệt; người xin nhận thông báo.

#### Scenario: Duyệt
- **WHEN** admin bấm Duyệt đơn đang chờ
- **THEN** đơn thành Đã duyệt, lưu người + giờ duyệt, người xin nhận thông báo, đơn hiện trên lịch nghỉ

#### Scenario: Không phải admin
- **WHEN** user thường cố đổi trạng thái đơn sang Đã duyệt
- **THEN** DB từ chối

### Requirement: Lịch nghỉ của nhân viên
Mọi user SHALL xem lịch tháng các ngày nghỉ đã duyệt của mọi nhân viên; admin thấy thêm đơn chờ duyệt.

#### Scenario: Nghỉ nhiều ngày
- **WHEN** một đơn đã duyệt kéo dài 3 ngày trong cùng tuần
- **THEN** lịch vẽ 1 thanh liền 3 ô ngày với avatar + tên, màu theo loại nghỉ

#### Scenario: Chọn ngày
- **WHEN** user bấm 1 ngày
- **THEN** panel liệt kê những người nghỉ ngày đó (tên, bộ phận, loại, buổi, khoảng ngày)
