## Why

Status khách (`customers.stage`) đang nửa tay nửa tự động. Chỉ 2 việc tự chuyển: lịch Đã đến → Đã đến, bán thẻ → Đã mua. Đo trên DB 16/12/2026, chỉ khách CRM:

- Tạo lịch cho khách có sẵn ở trang Lịch hẹn không đổi Status; 6 khách Đang tư vấn có lịch.
- 33 khách Đã đặt cọc không có số tiền; 2 khách có tiền cọc mà Status thấp hơn.
- 24 khách Đã mua không có thẻ nào, vì form cho chọn tay.
- Form khách và lead-form gửi lại cả Status cũ, đè lên giá trị hệ thống vừa đặt.
- 11 lịch còn "Chưa đến" dù thẻ bán đúng ngày hẹn; 10 lịch trong đó là lịch thứ hai cùng ngày của khách đã có lịch Đã đến, nên mỗi ngày chỉ cập nhật 1 lịch.

## What Changes

- **Status tự nâng theo dữ liệu thật**, ở mọi đường ghi: có thẻ → Đã mua; có lịch đã đến → Đã đến; có tiền cọc → Đã đặt cọc; có lịch chờ từ hôm nay → Đã đặt lịch. Không bao giờ bị kéo xuống dưới mức này.
- **Không chọn tay** Đã đến và Đã mua. Form khách ở CRM chỉ còn chọn Đang tư vấn, Tiềm năng, Cân nhắc; thêm ô Tiền cọc.
- **Lead-form:** chọn ngày hẹn → Status tự sang Đã đặt lịch; nhập tiền cọc → tự sang Đã đặt cọc. Vừa chọn Đã đặt cọc thì bắt buộc có số tiền.
- **Bán thẻ** → lịch hôm đó còn Chưa đến / Đổi lịch tự thành Đã đến, gửi ShowUp lên Meta.
- **Quản trị viên xác nhận tour** → lịch cùng ngày của khách tự thành Đã thực hiện.

**Không làm:** đổi Status khi huỷ thẻ (chủ dự án chốt 16/12/2026: giữ như hiện nay); tự đổi lịch theo giờ; trạng thái "Không đến" (`close-overdue-visits`); tab Lỡ lịch, nút Đã gọi (`customer-stage-recovery`).

## Capabilities

### New Capabilities
- `customer-stage`: luật Status khách tự động.

### Modified Capabilities

## Impact

- Migration `20261216140000_auto_customer_stage.sql`
- `lib/customer-options.ts`, `types/customer.ts`, `app/(app)/{customers,appointments,cards}/actions.ts`, `app/lead-form/actions.ts`
- `components/customers/{customer-dialog,potential-manager}.tsx`, `components/lead-form/lead-form.tsx`, `messages/*.json`
