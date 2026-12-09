## ADDED Requirements

### Requirement: Gán khách WA vào chiến dịch qua Pancake
Hệ thống SHALL gán KH tiềm năng WhatsApp nhắn vào số đã nối Pancake vào chiến dịch FB theo ad_id lần bấm quảng cáo gần nhất mà Pancake ghi nhận.

#### Scenario: Khách WA bấm quảng cáo
- **WHEN** khách WA3455 có tag booking trong kỳ và Pancake có ad_click ad_id thuộc chiến dịch X
- **THEN** chiến dịch X được cộng 1 KH tiềm năng và 1 Đặt lịch, số WA-3455 vẫn được cộng như cũ

#### Scenario: Số chưa nối Pancake
- **WHEN** khách nhắn vào WA4943 (chưa nối Pancake)
- **THEN** khách chỉ được tính ở phễu theo số WA, không tra Pancake

#### Scenario: Pancake lỗi
- **WHEN** thiếu `PANCAKE_JWT` hoặc Pancake trả lỗi
- **THEN** trang Marketing vẫn hiện đủ số liệu khác và 1 dòng lỗi Pancake

### Requirement: Phễu theo chiến dịch trên trang Marketing
Bảng chiến dịch SHALL có cột KH tiềm năng, Đặt lịch, Đến cơ sở (khách WA qua Pancake + khách IG qua SMAX), cả trên máy tính và điện thoại.

#### Scenario: Chiến dịch không có khách
- **WHEN** chiến dịch không có KH tiềm năng nào trong kỳ
- **THEN** các ô phễu hiện "—"

### Requirement: Tỉ lệ biết nguồn QC theo số WA
Khối "Theo số WA" SHALL hiện dòng "Biết nguồn QC" = % KH tiềm năng của số đó tra được ad_id; số chưa nối Pancake hiện "—".

#### Scenario: Số đã nối Pancake
- **WHEN** WA-1791 có 20 KH tiềm năng, 15 người tra được ad_id
- **THEN** dòng Biết nguồn QC hiện 75%

### Requirement: Tra ad_id nhanh, có cache
Hệ thống SHALL chỉ tra Pancake cho KH tiềm năng WA, lưu kết quả vào DB; đã có ad_id thì không tra lại, chưa có thì tra lại sau 6 giờ.

#### Scenario: Mở lại cùng khoảng ngày
- **WHEN** người dùng mở lại trang Marketing cùng khoảng ngày trong vòng 6 giờ
- **THEN** không có lượt gọi Pancake nào cho khách đã tra
