## ADDED Requirements

### Requirement: Gắn người giới thiệu cho khách
Người có `customers.edit` SHALL chọn được 1 người giới thiệu (tên + SĐT) cho khách ở drawer khách (trang Khách hàng, Khách tiềm năng), lưu ở `customers.referrer_id`. Khách không bắt buộc có người giới thiệu.

#### Scenario: Chọn người đã có
- **WHEN** Telesales gõ "0912" ở ô Người giới thiệu, chọn "Lan · 0912345678" rồi lưu
- **THEN** khách có `referrer_id` = Lan

#### Scenario: Thêm người mới ngay trong ô
- **WHEN** bấm "+ Thêm người giới thiệu", nhập Tên "Hoa", SĐT "0987 654 321", lưu
- **THEN** tạo người giới thiệu Hoa với SĐT `0987654321` và ô tự chọn Hoa

#### Scenario: SĐT đã tồn tại
- **WHEN** thêm người giới thiệu với SĐT trùng người đã có
- **THEN** không tạo mới, ô chọn người đã có (tên cũ giữ nguyên)

#### Scenario: Lead form không có ô người giới thiệu
- **WHEN** Telesales cập nhật khách qua `/lead-form`
- **THEN** form không hiện người giới thiệu và `referrer_id` của khách không đổi

### Requirement: Khoá người giới thiệu khi khách đã mua
Khi khách đã có thẻ liệu trình chưa huỷ và đã có người giới thiệu, hệ thống SHALL chỉ cho admin đổi hoặc gỡ người giới thiệu. Thêm lần đầu (đang trống) không bị chặn.

#### Scenario: Sales đổi người giới thiệu của khách đã mua
- **WHEN** Sales đổi người giới thiệu của khách đã có thẻ từ Lan sang Hoa
- **THEN** DB từ chối, drawer báo lỗi, khách vẫn là Lan

#### Scenario: Thêm lúc bán thẻ
- **WHEN** khách đã có thẻ, chưa có người giới thiệu, Sales chọn Lan
- **THEN** lưu thành công

#### Scenario: Admin đổi
- **WHEN** admin đổi người giới thiệu của khách đã mua
- **THEN** lưu thành công; tiền thực thu của khách tính cho người mới

### Requirement: Tính hoa hồng giới thiệu
Hệ thống SHALL tính hoa hồng mỗi người giới thiệu = `REFERRAL_RATE` × Σ tiền thực thu của mọi thẻ chưa huỷ của các khách (chưa xoá) mà người đó giới thiệu, cộng dồn toàn thời gian. Tiền thực thu = cọc trừ vào thẻ + các lần thu − hoàn (khớp `cardMoney().collected`).

#### Scenario: Khách trả nhiều lần
- **WHEN** khách của Lan có thẻ cọc trừ 1.000.000 và 2 lần thu 2.000.000 + 3.000.000, tỷ lệ 5%
- **THEN** tiền thực thu của Lan = 6.000.000, hoa hồng = 300.000

#### Scenario: Hoàn tiền
- **WHEN** thẻ trên hoàn khách 1.000.000
- **THEN** tiền thực thu = 5.000.000, hoa hồng = 250.000

#### Scenario: Thẻ huỷ
- **WHEN** thẻ của khách bị huỷ
- **THEN** thẻ không được tính

#### Scenario: Người xem không có quyền thẻ
- **WHEN** kế toán có `referrals.view` nhưng không có `cards.view` mở `/referrals`
- **THEN** vẫn thấy đúng tiền thực thu (đọc qua RPC), không xem được chi tiết thẻ

### Requirement: Ghi chi hoa hồng
Người có `referrals.edit` SHALL ghi được lần chi hoa hồng (số tiền > 0, ghi chú) cho 1 người giới thiệu. Lần chi không sửa được; chỉ admin xoá. Còn phải trả = hoa hồng − Σ đã chi.

#### Scenario: Ghi chi
- **WHEN** Lan có hoa hồng 300.000, chưa chi; kế toán ghi chi 300.000
- **THEN** Đã chi = 300.000, Còn phải trả = 0; lần chi lưu người ghi + thời điểm

#### Scenario: Hoàn tiền sau khi đã chi
- **WHEN** sau lần chi trên, thẻ hoàn 1.000.000
- **THEN** Còn phải trả = −50.000, hiện đỏ

#### Scenario: Không phải admin xoá lần chi
- **WHEN** người không phải admin xoá lần chi
- **THEN** bị từ chối

### Requirement: Trang Người giới thiệu
Người có `referrals.view` SHALL xem trang `/referrals`: mỗi người giới thiệu 1 dòng với số khách đã giới thiệu, số khách đã mua (có thẻ), tiền thực thu, hoa hồng, đã chi, còn phải trả; tìm theo tên / SĐT; drawer chi tiết liệt kê khách được giới thiệu và lịch sử chi. Người không có quyền không thấy menu và bị chặn route.

#### Scenario: Xem danh sách
- **WHEN** admin mở `/referrals`
- **THEN** thấy bảng người giới thiệu kèm các cột tiền và 4 thẻ số tổng

#### Scenario: Không có quyền
- **WHEN** Telesales (không có `referrals.view`) vào `/referrals`
- **THEN** bị chuyển hướng như các trang không có quyền khác

#### Scenario: Xoá người giới thiệu còn khách
- **WHEN** xoá người giới thiệu còn khách hoặc lần chi gắn vào
- **THEN** bị từ chối, báo "Còn khách / lần chi gắn với người này"
