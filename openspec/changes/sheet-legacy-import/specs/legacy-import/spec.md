# legacy-import

## ADDED Requirements

### Requirement: Chỉ import khách đã đặt lịch hoặc đã đến
Bộ import SHALL tạo / cập nhật khách chỉ với SĐT xuất hiện trong tab lịch hẹn hoặc tab khách đã đến. SĐT chỉ có trong tab lead SHALL không được import.

#### Scenario: Lead chỉ nhắn tin
- **WHEN** SĐT chỉ có trong tab `DATA 426`
- **THEN** không tạo khách

#### Scenario: Khách có lịch hẹn
- **WHEN** SĐT có trong `JANJI TEMU 826`
- **THEN** khách được tạo (hoặc gộp nếu đã có trên CRM)

### Requirement: Gộp theo SĐT, không ghi đè CRM
SĐT SHALL chuẩn hoá theo `formatPhone`. Khách đã có trên CRM SHALL giữ nguyên các trường đang có giá trị; import chỉ điền trường trống và thêm thẻ / lịch hẹn / lịch sử buổi làm.

#### Scenario: Khách đã có
- **WHEN** sheet có `8.1200001111E10` và CRM có `0812-0000-1111` giai đoạn `deposited`
- **THEN** không tạo khách mới, giai đoạn vẫn `deposited`

### Requirement: Doanh thu sheet thành thẻ liệu trình đánh dấu nguồn
Mỗi khối `Service :` có `Price` SHALL thành 1 thẻ liệu trình có `sheet_ref`, mã tiền tố `SH`, dòng dịch vụ theo bảng ánh xạ, voucher, cọc và từng lần `Paid` là 1 thanh toán. Khối không có `Price`, có tên dịch vụ chưa ánh xạ, hoặc thu vượt giá SHALL không tạo thẻ và SHALL có trong báo cáo bất thường.

#### Scenario: Bóc đủ
- **WHEN** ô ghi `Service : Shading Ombre / Price : Rp. 3.000.000 / Voucher : Rp. 500.000 / Dp : Rp 100.000 / Paid : Rp. 2.400.000 (1/11)`
- **THEN** thẻ SH… giá trị 2.500.000, đã thu 2.500.000, công nợ 0, thanh toán ngày 01/11

#### Scenario: Ghi tắt
- **WHEN** ô chỉ ghi `LUNAS`
- **THEN** không tạo thẻ, dòng vào báo cáo

### Requirement: Không nhân đôi giao dịch
Giao dịch chép ở nhiều tab SHALL chỉ tạo 1 thẻ. Giao dịch đã có thẻ CRM cùng khách trong ± 3 ngày SHALL bị bỏ. Chạy lại bộ import SHALL không tạo thêm dòng nào.

#### Scenario: Chạy lại
- **WHEN** chạy lại cùng file sql
- **THEN** số khách / thẻ / thanh toán không đổi

### Requirement: Hoàn tác theo lô
Mọi dòng do import tạo SHALL truy được qua `sheet_ref` và xoá được cả lô mà không đụng dữ liệu CRM.

#### Scenario: Huỷ lô
- **WHEN** chạy câu xoá theo `sheet_ref is not null`
- **THEN** thẻ / lịch hẹn / khách do sheet tạo biến mất, khách CRM có sẵn còn nguyên
