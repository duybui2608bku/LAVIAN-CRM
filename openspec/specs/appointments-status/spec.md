# appointments-status Specification

## Purpose

Lịch hẹn lưu việc khách tới cơ sở, không lưu tiền. Luật ở `lib/appointments.ts`, `lib/kpi.ts` và trigger trên `clinic_appointments`.

## Requirements

### Requirement: Trạng thái khách đến
`visit_status` SHALL là một trong: Chưa đến, Đã đến, Đang thực hiện, Đã thực hiện, Đã đến không mua, Đổi lịch, Huỷ. Đã đến, Đang thực hiện, Đã thực hiện và Đã đến không mua đều tính là khách đã đến; `checked_in` do trigger tự đồng bộ.

#### Scenario: Chuyển sang Đang thực hiện
- **WHEN** Sales đổi lịch sang Đang thực hiện
- **THEN** `checked_in` thành true

### Requirement: Hiện Đã mua
Lịch có `visit_status` = arrived và có thẻ chưa huỷ, chưa hoàn hết tiền (`isSoldCard`) SHALL hiện là Đã mua ở mọi bảng, bộ lọc và hồ sơ 360° (`shownVisitStatus`). Đã mua không lưu DB, không chọn tay, vẫn tính là khách đã đến trong mọi số liệu; lọc Đã đến SHALL gồm cả Đã mua. Đang thực hiện và Đã thực hiện giữ nguyên dù có thẻ.

#### Scenario: Bán thẻ rồi huỷ thẻ
- **WHEN** lịch Đã đến được bán thẻ
- **THEN** trạng thái hiện Đã mua; huỷ thẻ thì hiện lại Đã đến

#### Scenario: Hoàn tiền thẻ
- **WHEN** quản trị viên duyệt hoàn hết số đã thu (gồm cọc)
- **THEN** lịch hiện lại Đã đến; hoàn một phần thì vẫn hiện Đã mua

### Requirement: Đã đến không mua
Đã đến không mua SHALL cần lý do, và SHALL NOT chọn được khi lịch còn thẻ chưa huỷ, chưa hoàn hết tiền.

#### Scenario: Mua rồi không làm được
- **WHEN** thẻ của lịch đã hoàn hết tiền
- **THEN** Sales đổi được lịch sang Đã đến không mua

#### Scenario: Chưa ghi hoàn tiền
- **WHEN** thẻ còn tiền đã thu, chọn Đã đến không mua
- **THEN** bị chặn với lỗi `noPurchaseHasCard`

### Requirement: Ai đổi được trạng thái
Sales, Sales Leader và quản trị viên SHALL đổi được mọi trạng thái; Master và Master Leader chỉ chọn được Đã thực hiện; người khác có quyền sửa lịch chỉ đổi được giữa Chưa đến, Đổi lịch và Huỷ.

#### Scenario: Telesales đánh dấu Đã đến
- **WHEN** Telesales đổi lịch sang Đã đến
- **THEN** bị chặn với lỗi `visit_status_forbidden`

### Requirement: Người thực hiện
Đang thực hiện SHALL cần Master hoặc Sales; Đã thực hiện SHALL cần Master. Lịch đã có Sales thì không gỡ về trống.

#### Scenario: Hoàn thành thiếu Master
- **WHEN** chọn Đã thực hiện khi ô Master trống
- **THEN** bị chặn, ô Master báo lỗi

### Requirement: Xác nhận lịch
Cột Xác nhận lịch SHALL có 4 giá trị; Huỷ và Đổi lịch đọc từ `visit_status`, chỉ Chờ và Đã xác nhận lưu ở `booking_confirm`. Khách đã đến thì SHALL NOT huỷ hay đổi lịch ở cột này.

Khách đã đến SHALL hiện và đếm là Đã xác nhận, kể cả khi `booking_confirm` còn Chờ.

#### Scenario: Khách đến khi Telesales chưa xác nhận
- **WHEN** lịch có `booking_confirm` = pending và `visit_status` = arrived
- **THEN** cột Xác nhận lịch hiện Đã xác nhận

#### Scenario: Xác nhận lại lịch đã huỷ
- **WHEN** chọn Đã xác nhận cho lịch đang Huỷ
- **THEN** `visit_status` về Chưa đến

### Requirement: Giai đoạn khách theo lịch
Khách đến lần đầu SHALL chuyển giai đoạn Đã đến, trừ khách đã ở Đã mua. Bỏ đánh dấu lịch đã đến duy nhất SHALL đưa khách từ Đã đến về Đã đặt lịch.

#### Scenario: Khách cũ quay lại
- **WHEN** khách Đã mua đến buổi dặm
- **THEN** giai đoạn vẫn là Đã mua

### Requirement: Không trùng lịch, có nhật ký
Một khách SHALL NOT có 2 lịch cùng giờ; mọi thay đổi lịch SHALL ghi vào `clinic_appointment_logs`. Xoá lịch cần quyền `appointments.delete`.

#### Scenario: Bấm tạo 2 lần
- **WHEN** tạo 2 lịch cùng khách cùng giờ
- **THEN** lần thứ hai bị chặn

#### Scenario: Tạo thêm lịch cùng ngày
- **WHEN** tạo lịch cho khách đã có lịch chưa Huỷ / Đổi lịch trong cùng ngày (giờ Việt Nam / Jakarta, UTC+7)
- **THEN** form hỏi lại, nêu giờ các lịch đó; chỉ tạo khi người dùng bấm "Vẫn tạo"
