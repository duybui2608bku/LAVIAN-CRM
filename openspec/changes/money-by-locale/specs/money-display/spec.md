## ADDED Requirements

### Requirement: Số tiền chỉ xem theo ngôn ngữ
Mọi số tiền chỉ xem trong CRM SHALL hiện VND khi giao diện là tiếng Việt và Rupiah khi là tiếng Indonesia hoặc tiếng Anh, trừ tiền quảng cáo ở trang Marketing (tiền gốc của tài khoản) và công, giá tour của Master (luôn VND).

#### Scenario: Báo cáo Sales bằng tiếng Việt
- **WHEN** giá trị thẻ bán là 100.000.000 IDR, tỷ giá 1,6
- **THEN** ô số và bảng cùng hiện 160.000.000 ₫

### Requirement: Nhập tiền bằng Rupiah
Ô nhập tiền SHALL nhận Rupiah ở mọi ngôn ngữ và SHALL hiện "Rp" trong ô; số đi kèm trong form nhập SHALL cùng là Rupiah.

#### Scenario: Thu tiền bằng tiếng Việt
- **WHEN** thẻ còn nợ 1.000.000 IDR
- **THEN** khối giá trị thẻ hiện 1.600.000 ₫, cạnh ô thu tiền hiện công nợ Rp 1.000.000
