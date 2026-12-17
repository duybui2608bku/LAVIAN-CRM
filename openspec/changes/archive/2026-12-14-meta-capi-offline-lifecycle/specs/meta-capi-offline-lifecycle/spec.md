# meta-capi-offline-lifecycle

## ADDED Requirements

### Requirement: Gửi ShowUp khi khách đến
Khi lịch hẹn chuyển từ trạng thái chưa đến (`waiting`, `rescheduled`, `cancelled`) sang trạng thái đến (`arrived`, `in_progress`, `done`), hoặc được tạo mới ở trạng thái đến, CRM SHALL gửi sự kiện `ShowUp` (`action_source: physical_store`, `order_id` = `showup-<appointmentId>`).

#### Scenario: Sales chuyển lịch sang Đã đến
- **WHEN** Sales đổi Status lịch từ Chưa đến sang Đã đến
- **THEN** Meta nhận `ShowUp` của khách đó

#### Scenario: Đổi giữa các trạng thái đến
- **WHEN** lịch đổi từ Đã đến sang Đang thực hiện / Đã thực hiện
- **THEN** không gửi thêm `ShowUp`

### Requirement: Gửi Purchase khi bán thẻ liệu trình
Bán thẻ SHALL gửi `Purchase` với `value` = tổng giá bán các DV của thẻ, `currency` = `IDR`, `order_id` = `purchase-<cardId>`. Bán thêm DV SHALL gửi `Purchase` với `value` = tổng giá các DV vừa thêm, `order_id` = `purchase-<id DV đầu tiên vừa thêm>`.

#### Scenario: Bán thẻ 2 DV
- **WHEN** Sales bán thẻ gồm DV 3.000.000 và 2.000.000 IDR
- **THEN** Meta nhận `Purchase` value 5000000, currency IDR

#### Scenario: Hoàn / huỷ thẻ, thu tiền
- **WHEN** thu tiền, hoàn tiền, huỷ thẻ hoặc xoá DV
- **THEN** không gửi sự kiện

### Requirement: Gửi không ảnh hưởng nghiệp vụ
Gửi ShowUp / Purchase SHALL chạy nền sau khi lưu thành công; lỗi Meta chỉ ghi log; khách không có SĐT hoặc thiếu env SHALL bỏ qua.

#### Scenario: Meta lỗi khi bán thẻ
- **WHEN** Meta trả lỗi
- **THEN** thẻ vẫn được tạo, server log lỗi
