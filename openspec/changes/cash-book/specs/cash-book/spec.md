## ADDED Requirements

### Requirement: Tồn quỹ theo ngày
Tồn cuối SHALL bằng tồn đầu + Thực thu − Chi Ads − Chi khác và là tồn đầu của ngày sau.

#### Scenario: Tháng có nhập tồn đầu
- **WHEN** quản trị viên nhập tồn đầu của một tháng
- **THEN** tồn đầu ngày 1 tháng đó là số đã nhập, không phải tồn cuối ngày trước

#### Scenario: Tháng không nhập
- **WHEN** tháng chưa nhập mà tháng trước đó đã nhập
- **THEN** tồn chạy tiếp từ tháng đã nhập gần nhất

#### Scenario: Chưa biết
- **WHEN** chưa nhập tháng nào trước kỳ đang xem, hoặc Facebook lỗi
- **THEN** tồn hiện "—", không coi là 0

### Requirement: Chi khác
Khoản chi SHALL cộng vào cột Chi khác theo ngày chi. Chỉ quản trị viên đọc, thêm, sửa, xoá được.

#### Scenario: Thêm khoản chi
- **WHEN** quản trị viên lưu khoản chi ngày 01/01
- **THEN** Chi khác, Tổng chi của ngày 01/01 tăng đúng số đó và tồn các ngày sau giảm theo
