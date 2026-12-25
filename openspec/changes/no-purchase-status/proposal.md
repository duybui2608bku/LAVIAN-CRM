## Why

Khách đến mà không mua đang nằm chung ở "Đã đến", nên không biết bao nhiêu khách không chốt được và vì sao.

## What Changes

- Lịch hẹn có thêm trạng thái **Đã đến không mua**, bắt buộc chọn lý do (danh sách cố định); chọn "Khác" thì phải ghi rõ. Lý do nào cũng ghi thêm chi tiết được.
- Trạng thái này vẫn tính là khách đã đến, nên Khách đến và Tỉ lệ chốt không đổi cách tính.
- Báo cáo Sales thêm cột **Không mua** theo từng Sales và bảng **Lý do không mua**.
- Báo cáo Sales thêm **TB / khách mua** = Giá trị thẻ bán / số khách mua, mỗi khách đếm một lần (yêu cầu thêm 25/12).
- Lịch đã có thẻ thì không chọn được. Khách đổi ý mua: đổi lại Đã đến rồi bán thẻ; bán thẻ từ nơi khác trong ngày thì hệ thống tự đổi lại Đã đến.

**Không làm:** tự chuyển lịch Đã đến cũ chưa có thẻ sang trạng thái mới; liệt kê tên khách trong báo cáo.

## Capabilities

### Modified Capabilities
- `appointments-status`: thêm trạng thái và lý do.
- `sales-report`: thêm số khách không mua và lý do.

## Impact

- Migration `20261225170000_no_purchase_status.sql`, chạy TRƯỚC khi deploy.
- `types/appointment.ts`, `lib/{appointments,kpi,sales-report,assistant-knowledge}.ts`, `app/(app)/{appointments,cards/report,customers}/`, `components/{appointments,customers,reports}/`, `messages/*.json`
