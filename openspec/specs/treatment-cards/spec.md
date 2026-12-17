# treatment-cards Specification

## Purpose

Thẻ liệu trình là nguồn doanh thu duy nhất của CRM. Luật tiền ở `lib/cards.ts` (`cardMoney`) và trigger trong DB; hàm `referral_collected` phải cho cùng số Đã thu. Kiểm tra số liệu: `supabase/checks/money.sql`.

## Requirements

### Requirement: Cách tính tiền của thẻ
Hệ thống SHALL tính Giá trị = tổng giá dịch vụ − tiền hoàn từng dịch vụ (dữ liệu cũ) − voucher; Đã thu = cọc trừ vào thẻ + tổng khoản thu; Công nợ = Giá trị − Đã thu. Voucher là giảm giá, SHALL NOT tính là tiền thu. Đơn vị là Rupiah.

#### Scenario: Thẻ có cọc và voucher
- **WHEN** thẻ 5.000.000 có cọc 1.000.000, voucher 500.000, đã thu 2.000.000
- **THEN** Giá trị 4.500.000, Đã thu 3.000.000, Công nợ 1.500.000

### Requirement: Tạo thẻ
Hệ thống SHALL yêu cầu quyền `cards.edit` và ít nhất 1 dịch vụ; nếu bán từ lịch hẹn thì khách phải đã đến. Tạo thẻ SHALL tự trừ phần cọc chưa dùng (không quá số phải trả) và đưa khách về giai đoạn Đã mua.

#### Scenario: Khách chưa đến
- **WHEN** bán thẻ từ một lịch còn Chưa đến
- **THEN** bị chặn với lỗi `appointment_not_arrived`

#### Scenario: Cọc đã dùng ở thẻ trước
- **WHEN** khách cọc 1.000.000 đã trừ hết vào thẻ đầu, mua thẻ thứ hai
- **THEN** thẻ thứ hai trừ cọc 0

### Requirement: Mỗi nhóm một dịch vụ chính
Hệ thống SHALL chỉ cho 1 dịch vụ tạo tour trong mỗi nhóm trên 1 thẻ; mực, phí Master và sản phẩm không giới hạn.

#### Scenario: Thêm kiểu mày thứ hai
- **WHEN** thẻ đã có 1 dịch vụ mày, thêm dịch vụ mày khác
- **THEN** bị chặn với lỗi `service_group_taken`

### Requirement: Thu tiền
Hệ thống SHALL chỉ cho thu không quá Công nợ còn lại và hoàn không quá số đã thu; thẻ đã huỷ hoặc đã hoàn SHALL NOT nhận khoản thu mới. Người thu và giờ thu do DB ghi, chỉ quản trị viên đổi được giờ thu.

#### Scenario: Thu quá công nợ
- **WHEN** công nợ còn 500.000, thu 600.000
- **THEN** bị chặn với lỗi `payment_over_due`

### Requirement: Voucher
Hệ thống SHALL cho mỗi khách dùng 1 voucher cho các thẻ chưa huỷ: dùng trong ngày phát giảm 500.000, sau ngày phát 300.000, không hết hạn. Sales SHALL phát tối đa 30 mã mỗi người mỗi tháng.

#### Scenario: Dùng hôm sau
- **WHEN** mã phát hôm qua được nhập hôm nay
- **THEN** giảm 300.000

### Requirement: Hoàn tiền cả thẻ
Hệ thống SHALL hoàn theo thẻ, không theo dịch vụ: Sales gửi yêu cầu, quản trị viên duyệt, số hoàn không quá Đã thu. Sau khi hoàn, Công nợ SHALL bằng 0, tour chưa ai nhận và tour dự kiến bị xoá.

#### Scenario: Duyệt hoàn một phần
- **WHEN** thẻ đã thu 3.000.000, duyệt hoàn 1.000.000
- **THEN** Giá trị và Đã thu còn 2.000.000, Công nợ 0

### Requirement: Huỷ thẻ và gỡ dịch vụ
Hệ thống SHALL chỉ cho huỷ thẻ trên giao diện khi tổng khoản thu bằng 0 và chưa tour nào có Master; gỡ dịch vụ chỉ khi chưa có tour thật và thẻ còn ít nhất 1 dịch vụ khác.

#### Scenario: Huỷ thẻ đã thu tiền
- **WHEN** thẻ có khoản thu 1.000.000 chưa hoàn
- **THEN** bị chặn, phải hoàn khoản thu trước

### Requirement: Thẻ nhập từ Google Sheet
Thẻ có `sheet_ref` SHALL chỉ xem được, cho tới khi người có quyền `cards.edit` bấm dùng tiếp. Khi đó thẻ SHALL thành thẻ CRM bình thường; phần cọc chưa dùng trùng với khoản "Sheet: Dp" bị bỏ khỏi tiền cọc của khách để không tính hai lần.

#### Scenario: Thu tiền ở thẻ sheet
- **WHEN** thêm khoản thu vào thẻ chưa dùng tiếp
- **THEN** bị chặn với lỗi `sheet_card_readonly`

### Requirement: Nhật ký thẻ
Mọi thay đổi thẻ, dịch vụ, khoản thu và tour SHALL được trigger ghi vào `card_audit`, kể cả khi sửa bằng SQL.

#### Scenario: Xoá khoản thu
- **WHEN** quản trị viên xoá một khoản thu
- **THEN** `card_audit` có dòng DELETE giữ nguyên số tiền cũ
