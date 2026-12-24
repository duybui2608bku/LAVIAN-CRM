## ADDED Requirements

### Requirement: Chặn duyệt trùng ngày cùng bộ phận
Hệ thống SHALL từ chối duyệt đơn nghỉ, với mọi người duyệt kể cả quản trị viên, khi đã có người đang hoạt động cùng bộ phận (gộp Leader) được duyệt nghỉ trùng ít nhất một ngày. Câu báo lỗi SHALL nêu tên người đó. Đơn giữ nguyên Chờ duyệt.

#### Scenario: Duyệt tay đơn trùng ngày
- **WHEN** một Telesales đã được duyệt nghỉ 28/12 và quản trị viên bấm Duyệt đơn 28/12 của Telesales khác
- **THEN** hệ thống báo tên người đang nghỉ, đơn vẫn Chờ duyệt

#### Scenario: Huỷ phép người trước rồi duyệt
- **WHEN** quản trị viên huỷ phép người thứ nhất rồi duyệt đơn người thứ hai
- **THEN** đơn thứ hai thành Đã duyệt

#### Scenario: Khác bộ phận
- **WHEN** một Telesales đã được duyệt nghỉ 28/12 và quản trị viên duyệt đơn 28/12 của một Sales
- **THEN** đơn thành Đã duyệt

#### Scenario: Từ chối, huỷ đơn trùng ngày
- **WHEN** người duyệt từ chối đơn trùng ngày, hoặc huỷ một đơn đã duyệt đang trùng ngày
- **THEN** thao tác thành công như cũ
