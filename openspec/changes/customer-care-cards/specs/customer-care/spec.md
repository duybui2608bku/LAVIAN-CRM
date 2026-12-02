# customer-care

## ADDED Requirements

### Requirement: Menu Chăm sóc khách hàng
App SHALL có menu cấp 1 "Chăm sóc khách hàng" với mục con "Thẻ liệu trình" (`/care/cards`), chỉ hiện với user có `care.view` (admin luôn thấy). Menu Khách hàng SHALL NOT còn "Đến hạn liệu trình"; mở `/customers/journey` hoặc `/care` SHALL chuyển sang `/care/cards`.

#### Scenario: Telesales thấy menu
- **WHEN** Telesales (bộ phận có `care.view`) đăng nhập
- **THEN** sidebar có "Chăm sóc khách hàng → Thẻ liệu trình", menu Khách hàng không còn "Đến hạn liệu trình"

#### Scenario: Không có quyền
- **WHEN** Master (không có `care.view`) mở `/care/cards`
- **THEN** bị chặn như trang không có quyền khác và không thấy menu CSKH

#### Scenario: Link cũ
- **WHEN** user mở thông báo cũ trỏ tới `/customers/journey`
- **THEN** được chuyển tới `/care/cards`

### Requirement: Quyền care.view / care.edit
Hệ thống SHALL có module quyền "Chăm sóc khách hàng" gồm `care.view` (xem trang) và `care.edit` (ghi / hoàn tác lượt hỏi thăm), chỉnh ở trang Phân quyền. Migration SHALL thêm 2 quyền cho `telesales`, `telesales_leader` và giữ nguyên quyền khác.

#### Scenario: Chạy lại migration
- **WHEN** migration chạy 2 lần
- **THEN** mỗi bộ phận có đúng 1 bản `care.view`, `care.edit`, các quyền khác không đổi

### Requirement: Khách cần hỏi thăm
Tour đã làm = tour thật (không dự kiến), chưa xoá, đã có Master, ngày tour ≤ hôm nay, thuộc thẻ chưa huỷ / chưa hoàn. Khách SHALL nằm trong "Cần hỏi thăm" khi có tour đã làm có ngày sau mốc lượt hỏi thăm gần nhất của khách (chưa hỏi lần nào → có tour đã làm là cần). Mỗi khách SHALL là 1 dòng, hiện tour đã làm gần nhất (ngày, Loại, dịch vụ, Master), số tour chưa hỏi thăm và số ngày đã chờ. Không có mốc ngày cố định.

#### Scenario: Tour vừa làm
- **WHEN** tour Làm mới ngày 01/12 đã có Master, khách chưa được hỏi thăm, hôm nay 02/12
- **THEN** khách có dòng "Hỏi thăm sau tour" · Làm mới · Master · "Chờ 1 ngày"

#### Scenario: Chưa làm hoặc chưa có Master
- **WHEN** khách chỉ có tour dự kiến, tour ngày tương lai, hoặc tour đã qua ngày nhưng chưa có Master
- **THEN** khách không nằm trong "Cần hỏi thăm"

#### Scenario: Nhiều tour chưa hỏi
- **WHEN** khách có tour Laser 1 ngày 23/11 và Laser 2 ngày 13/12 đều đã làm, chưa hỏi thăm lần nào
- **THEN** có 1 dòng hiện Laser 2 · 13/12 kèm "+1 tour"

#### Scenario: Tour mới sau khi đã hỏi thăm
- **WHEN** khách được hỏi thăm sau tour 23/11, rồi làm tour 13/12
- **THEN** ngày 13/12 khách quay lại "Cần hỏi thăm" với tour 13/12

### Requirement: Đến hạn liệu trình
Danh sách SHALL gồm việc Kiểm tra Laser / Plasma và Dặm tính như hiện tại (`journeyDue`: mày 20 / 45 ngày, môi 60 ngày); việc của khách có lịch hẹn sắp tới SHALL thuộc "Đã hẹn"; tạo tour kế tiếp SHALL làm việc tự hết.

#### Scenario: Đã hẹn chỉ áp cho liệu trình
- **WHEN** khách có lịch hẹn sắp tới, đồng thời đến hạn dặm và cần hỏi thăm
- **THEN** việc dặm ở "Đã hẹn", việc hỏi thăm vẫn ở "Cần làm"

### Requirement: Tour tiếp theo
Mỗi dòng SHALL hiện tour tiếp theo của khách: tour chưa xoá của thẻ hiệu lực, chưa làm, là tour dự kiến hoặc tour thật có ngày ≥ hôm nay; lấy tour ngày sớm nhất. Hiện ngày, Loại, dịch vụ và nhãn "Dự kiến" (tour dự kiến) hoặc "Đã lên lịch" (tour thật); không có → "Chưa có".

#### Scenario: Sau Laser
- **WHEN** khách làm Laser 1 ngày 01/12, lộ trình có tour dự kiến Làm mới ngày 21/12
- **THEN** cột Tour tiếp theo hiện "21/12 · Làm mới · <DV> · Dự kiến"

#### Scenario: Đã chốt tour thật
- **WHEN** đã tạo tour thật Laser 2 ngày 21/12
- **THEN** cột hiện "21/12 · Laser 2 · Đã lên lịch"

### Requirement: Ghi lượt hỏi thăm
User có `care.edit` SHALL bấm "Đã hỏi thăm" trên dòng cần hỏi thăm, nhập ghi chú tuỳ chọn, xác nhận. Hệ thống SHALL lưu lượt hỏi thăm (khách, mốc = ngày tour đã làm gần nhất, người, thời điểm); ghi chú (nếu có) SHALL thêm vào ghi chú khách nhãn "CSKH". Khách SHALL ra khỏi "Cần hỏi thăm". User không có `care.edit` SHALL NOT thấy nút.

#### Scenario: Ghi kèm ghi chú
- **WHEN** Telesales bấm "Đã hỏi thăm", ghi "Khách hơi sưng, đã dặn chườm lạnh", xác nhận
- **THEN** dòng biến mất, hồ sơ 360° có ghi chú nhãn CSKH nội dung đó, bộ lọc "Đã hỏi thăm" có lượt này

### Requirement: Hoàn tác lượt hỏi thăm
Người ghi lượt hỏi thăm hoặc admin SHALL hoàn tác được: từ nút "Hoàn tác" trong thông báo thành công, hoặc từ bộ lọc "Đã hỏi thăm" (lượt 7 ngày gần nhất). Hoàn tác SHALL xoá lượt và gỡ ghi chú CSKH đi kèm; khách SHALL quay lại "Cần hỏi thăm" nếu còn tour chưa hỏi. Người khác SHALL NOT hoàn tác được.

#### Scenario: Bấm nhầm
- **WHEN** Telesales bấm nhầm "Đã hỏi thăm" rồi bấm "Hoàn tác" trên thông báo
- **THEN** khách quay lại "Cần hỏi thăm" và ghi chú CSKH vừa thêm bị gỡ

#### Scenario: Người khác
- **WHEN** Telesales B thử hoàn tác lượt do Telesales A ghi
- **THEN** không có nút Hoàn tác cho B; gọi thẳng server cũng bị chặn

### Requirement: Thông báo sáng CSKH
Thông báo tổng hợp hằng ngày (1 / người / ngày) SHALL gửi cho user có `care.view`, gồm: việc liệu trình hạn hôm nay, quá hạn (khách của mình, chưa có lịch hẹn) và số khách của mình cần hỏi thăm; bấm mở `/care/cards`. Không có việc nào → không gửi.

#### Scenario: Có việc
- **WHEN** Telesales có 1 việc dặm quá hạn chưa hẹn và 2 khách cần hỏi thăm
- **THEN** chuông có 1 thông báo "1 khách quá hạn liệu trình · 2 khách cần hỏi thăm", bấm mở `/care/cards`
