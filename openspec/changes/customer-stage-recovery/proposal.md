## Why

Khách rơi khỏi phễu và giai đoạn khách không đáng tin. Đo trên DB 12/12/2026, chỉ khách CRM:

- Khoảng **120–140 khách** "Đã đặt lịch / Đã đặt cọc" lỡ lịch, không có lịch mới, chưa từng đến, chưa có thẻ (con số tuỳ cách đếm lịch hôm nay). Trang Khách tiềm năng chỉ lấy Tiềm năng / Cân nhắc nên không ai gọi lại.
- **137/148** lịch gọi lại đã quá hạn: chọn Tiềm năng thì giờ nhắc điền sẵn "bây giờ", nên vừa lưu đã quá hạn. Danh sách mất tác dụng.
- Giai đoạn bị kéo lùi: form khách và lead-form gửi lại cả bản ghi, đè giai đoạn mới bằng giá trị cũ. 24 khách "Đã mua" không có thẻ; 21 khách đã có lịch chờ mà vẫn "Đang tư vấn / Tiềm năng / Cân nhắc".
- **32 khách** "Đã đặt cọc" không có số tiền → KPI Đặt cọc đếm thiếu. Ô cọc là số cộng dồn nhưng không ghi rõ, khách cọc lần 2 dễ bị mất.
- **64 khách** không có người phụ trách đang làm việc (30 thuộc tài khoản bị khoá, 34 trống). Lead-form vẫn giữ người cũ; form lịch điền người bị khoá rồi báo lỗi khó hiểu.

## What Changes

- Tab **"Lỡ lịch"** ở Khách tiềm năng: khách đặt lịch / đặt cọc không còn lịch nào phía trước, chưa đến, chưa có thẻ. Khách đã cọc xếp trước.
- Trang này và Đặt lịch mặc định lọc **khách của tôi** với Telesales.
- Nút **"Đã gọi"**: hẹn lại +1 / +3 / +7 ngày kèm ghi chú, 1 thao tác. Giờ nhắc mặc định là 10:00 ngày mai.
- Giai đoạn do DB giữ đúng: còn thẻ → "Đã mua"; huỷ thẻ cuối → "Đã đến"; có lịch chờ → ít nhất "Đã đặt lịch"; gỡ "đã đến" → về "Đã đặt cọc" nếu có cọc. Không chọn tay "Đã mua".
- Form khách chỉ gửi trường đã đổi.
- "Đã đặt cọc" bắt buộc số tiền > 0; cạnh ô hiện "Tổng đã cọc · Đã trừ X · Còn Y".
- Khoá tài khoản: hiện số khách đang đứng tên, chọn người nhận rồi mới khoá. Người phụ trách không còn làm việc được coi như trống.
- Dọn dữ liệu: giai đoạn lệch, khách của người đã khoá.

**Không làm:** bảng hay giai đoạn mới cho khách lỡ lịch; quy trình hoàn/mất cọc (chờ sếp); tự động chia khách.

## Capabilities

### New Capabilities
- `customer-stage-recovery`: giai đoạn khách luôn khớp lịch và thẻ; khách lỡ lịch có người gọi lại.

### Modified Capabilities

## Impact

- Migration: trigger giai đoạn khách, RPC `reassign_customers`, RPC đọc khách lỡ lịch; script dữ liệu 1 lần.
- `app/(app)/customers/{actions.ts,potential/page.tsx,bookings/page.tsx}`, `app/(app)/{appointments,users}/actions.ts`, `app/lead-form/actions.ts`, `lib/customer-options.ts`
- `components/customers/{potential-manager,customers-manager}.tsx`, `components/lead-form/lead-form.tsx`, `components/users/users-manager.tsx`, `messages/*.json`
