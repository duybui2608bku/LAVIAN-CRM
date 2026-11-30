# meta-capi-lead-schedule

## ADDED Requirements

### Requirement: Gửi Lead khi khách có SĐT lần đầu từ form SMAX
Form SMAX SHALL gửi event `Lead` lên Meta Conversions API khi tạo khách có SĐT, hoặc khi cập nhật khách trước đó chưa có SĐT mà nay có SĐT. `event_id` SHALL là `lead-<customerId>`.

#### Scenario: Tạo khách WA có SĐT
- **WHEN** Telesales bấm Submit ở form SMAX với SĐT 0812-1214-1243
- **THEN** khách được lưu và Meta nhận event `Lead` với `ph` = SHA-256 của `6281212141243`

#### Scenario: Khách IG chưa có SĐT
- **WHEN** tạo khách IG không có SĐT
- **THEN** không gửi event; lần cập nhật sau có SĐT thì gửi `Lead`

#### Scenario: Cập nhật khách đã có SĐT
- **WHEN** cập nhật khách đã có SĐT từ trước
- **THEN** không gửi `Lead` lần nữa

### Requirement: Gửi Schedule khi tạo lịch hẹn
Mỗi lịch hẹn mới (form SMAX hoặc `/appointments`) của khách có SĐT SHALL gửi event `Schedule` với `event_id` = `schedule-<appointmentId>`.

#### Scenario: Booking từ form SMAX
- **WHEN** Telesales chọn Booking kèm lịch hẹn và bấm Submit
- **THEN** Meta nhận `Lead` và `Schedule`

#### Scenario: Tạo lịch ở trang Lịch hẹn
- **WHEN** nhân viên tạo lịch cho khách có sẵn
- **THEN** Meta nhận `Schedule` cho lịch đó

### Requirement: Gửi sự kiện không ảnh hưởng nghiệp vụ
Việc gửi SHALL chạy nền sau khi trả kết quả; Meta lỗi SHALL chỉ ghi log; thiếu `META_DATASET_ID` hoặc `META_CAPI_TOKEN` SHALL bỏ qua không gửi.

#### Scenario: Meta trả lỗi
- **WHEN** Meta trả 400 / mất mạng
- **THEN** khách và lịch hẹn vẫn lưu bình thường, server log lỗi
