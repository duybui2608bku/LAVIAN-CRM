# security-hardening-tour-upload

## ADDED Requirements

### Requirement: DB chặn đổi Master trái phép
Với user không phải admin, DB SHALL chỉ cho đổi `tours.technician_id` khi nhận tour trống (null → chính mình, bộ phận Master, không đổi cột khác) hoặc trả tour của mình (chính mình → null). Insert tour SHALL NOT kèm Master. Master SHALL chỉ sửa tour của chính mình. Tour đã có Master SHALL NOT bị non-admin xoá mềm.

#### Scenario: Master cướp tour qua REST
- **WHEN** Master B gọi REST cập nhật `technician_id = B` cho tour đang của Master A
- **THEN** DB raise `tour_master_locked` (42501), không lưu

#### Scenario: Master nhận tour trống
- **WHEN** Master bấm Nhận tour Chờ nhận
- **THEN** lưu bình thường

#### Scenario: Master sửa tour người khác qua REST
- **WHEN** Master B cập nhật `service_detail` tour của Master A
- **THEN** DB raise `tour_master_locked`

### Requirement: Cột hoàn tiền dòng thẻ chỉ ghi qua RPC
Role `authenticated` SHALL NOT update `refunded_at`, `refund_amount`, `refund_note` của `treatment_card_items`; chỉ còn `sessions`.

#### Scenario: Gọi REST ghi refund_amount
- **WHEN** user gọi REST update `refund_amount` dòng thẻ
- **THEN** Postgres báo thiếu quyền (42501)

### Requirement: Upload ảnh cần đăng nhập hoặc token lead-form
`POST /api/upload` SHALL nhận khi người gọi là user đang hoạt động, hoặc gửi kèm token hợp lệ (ký HMAC, còn hạn 24h) do trang lead-form cấp. File SHALL được nhận dạng bằng magic bytes là JPEG/PNG/GIF/WEBP/HEIC/AVIF.

#### Scenario: Gọi ẩn danh không token
- **WHEN** gọi `/api/upload` không đăng nhập, không token
- **THEN** trả 401

#### Scenario: SVG đổi đuôi .png
- **WHEN** user đăng nhập upload file SVG khai `image/png`
- **THEN** trả 400 "Vui lòng chọn tệp ảnh."

### Requirement: Admin bị khoá không gọi được action admin
`requireAdmin` SHALL từ chối khi `profiles.status` khác `active`.
