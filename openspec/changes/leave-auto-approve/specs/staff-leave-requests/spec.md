## ADDED Requirements

### Requirement: Tự động duyệt lịch OFF
Hệ thống SHALL duyệt ngay đơn nghỉ khi gửi nếu đạt đủ: báo trước ít nhất 3 ngày; không ai cùng bộ phận (gộp Leader) đã được duyệt nghỉ trùng ngày; tổng ngày Thứ 6 / 7 / Chủ nhật đã duyệt và xin mới của người đó không quá 1 trong mỗi tháng. Đơn không đạt SHALL ở Chờ duyệt kèm các điều kiện chưa đạt.

#### Scenario: Đạt đủ điều kiện
- **WHEN** ngày 22/12 nhân viên xin OFF Thứ 2 28/12 và không ai cùng nhóm nghỉ ngày đó
- **THEN** đơn thành Đã duyệt ngay, quản lý nhận tin để biết

#### Scenario: Báo trễ
- **WHEN** ngày 22/12 nhân viên xin OFF ngày 24/12
- **THEN** đơn Chờ duyệt, ghi "báo trước chưa đủ 3 ngày"; xin ngày 25/12 thì đủ hạn

#### Scenario: Trùng nhóm
- **WHEN** một Telesales đã được duyệt nghỉ 28/12 và Telesales khác (hoặc Leader Telesales) xin cùng ngày
- **THEN** đơn sau Chờ duyệt, ghi trùng người cùng nhóm; nhân viên Sales xin cùng ngày thì không bị ảnh hưởng

#### Scenario: Thứ 6, 7, Chủ nhật lần thứ hai trong tháng
- **WHEN** nhân viên đã được duyệt nghỉ một Thứ 7 và xin thêm một Chủ nhật cùng tháng
- **THEN** đơn Chờ duyệt, ghi quá 1 ngày T6–CN trong tháng; xin Thứ 2 – Thứ 5 thì không bị tính
