## ADDED Requirements

### Requirement: Hoa hồng tính cho người bán
Hoa hồng Sales SHALL tính cho người bán trên lịch hẹn của thẻ, trống thì lấy người tạo thẻ, và SHALL gộp theo tài khoản chứ không theo tên. Tiền không có người bán hợp lệ hoặc do admin đứng tên SHALL hiện riêng và SHALL NOT sinh hoa hồng.

#### Scenario: Admin nhập thẻ hộ Sales
- **WHEN** admin tạo thẻ từ lịch có người bán là Sales A
- **THEN** tiền thu của thẻ tính cho Sales A

#### Scenario: Hai nhân viên trùng tên
- **WHEN** hai tài khoản có cùng tên hiển thị
- **THEN** báo cáo có hai dòng riêng

### Requirement: Kỳ đã chốt không đổi
Khi đã đặt ngày chốt sổ, DB SHALL từ chối mọi thay đổi làm đổi doanh thu, hoa hồng hoặc công của các ngày đến hết ngày đó, kể cả với admin.

#### Scenario: Xoá khoản thu tháng trước
- **WHEN** sổ đã chốt đến 31/12 và admin xoá khoản thu ngày 20/12
- **THEN** DB từ chối, thông báo nêu ngày chốt và cách ghi điều chỉnh

#### Scenario: Ghi lùi ngày
- **WHEN** Sales ghi khoản thu với ngày 28/12 sau khi đã chốt
- **THEN** DB từ chối; ghi với ngày hôm nay thì được

#### Scenario: Huỷ thẻ có tiền trong kỳ đã chốt
- **WHEN** admin huỷ thẻ tạo ngày 10/12 có trừ cọc
- **THEN** DB từ chối và hướng dẫn hoàn thẻ

### Requirement: Đặt và lùi ngày chốt
Chỉ admin SHALL đặt được ngày chốt, ngày này SHALL trước hôm nay. Mỗi lần đặt hoặc lùi SHALL được ghi lại người và thời điểm. Trước khi chốt, hệ thống SHALL liệt kê tour chưa xác nhận, thẻ chưa có người bán và lịch quá giờ trong kỳ.

#### Scenario: Chốt khi còn tour chưa xác nhận
- **WHEN** admin chốt đến 31/12 mà còn 4 tour tháng 12 chưa xác nhận
- **THEN** hộp chốt nêu 4 tour đó; admin vẫn chốt được sau khi đồng ý

### Requirement: Công Master cố định khi xác nhận
Xác nhận tour SHALL lưu số công tại thời điểm đó. Báo cáo, Excel và phiếu SHALL dùng số đã lưu cho tour đã xác nhận, và SHALL tách công tạm tính của tour chưa xác nhận.

#### Scenario: Giá thẻ đổi sau khi xác nhận
- **WHEN** thẻ được chỉnh sau khi tour đã xác nhận
- **THEN** công của tour đó không đổi

#### Scenario: Xác nhận muộn
- **WHEN** tour ngày 30/12 được xác nhận ngày 03/01, sổ đã chốt đến 31/12
- **THEN** công tính vào tháng 1, phiếu vẫn ghi ngày làm 30/12
