## Context

`customers.stage` được ghi từ 5 nơi: form khách, lead-form, chuyển khách tiềm năng, trigger lịch, RPC bán thẻ. Mỗi nơi chỉ biết một phần sự thật.

## Goals / Non-Goals

**Goals:** một chỗ duy nhất quyết định Status; không có đường ghi nào kéo lùi được.

**Non-Goals:** hạ Status khi huỷ thẻ, khi lỡ hẹn; sửa dữ liệu cũ trong migration.

## Decisions

1. **Hàm `customer_auto_stage(id, stage, deposit)` trả về Status cao nhất mà dữ liệu chứng minh**, không thì giữ nguyên `stage`. Thứ tự: Đã mua > Đã đến > Đã đặt cọc > Đã đặt lịch > ba mức chọn tay.
2. **Trigger BEFORE trên `customers` sửa giá trị, không báo lỗi.** Telesales lưu form cũ vẫn lưu được các ô khác. Chọn tay Đã đến / Đã mua mà không có bằng chứng → giữ Status cũ.
3. **Chỉ nâng, không hạ**, trừ luật có sẵn: gỡ lịch đã đến duy nhất → Đã đặt lịch, có cọc thì Đã đặt cọc. Vì vậy huỷ thẻ không đổi Status.
4. **Chỉ xét lịch và thẻ CRM** (`sheet_ref is null`), theo quyết định tạm tắt dữ liệu sheet.
5. **Lịch chờ tính từ đầu ngày hôm nay.** Khách lỡ hẹn không bị khoá ở Đã đặt lịch: Telesales vẫn chuyển được về Cân nhắc để hẹn gọi lại.
6. **Bán thẻ và xác nhận tour cập nhật lịch bằng trigger**, không viết lại RPC `create_treatment_card`. Chốt quyền đổi trạng thái lịch bỏ qua khi thay đổi đến từ trigger khác (`pg_trigger_depth() > 1`), vì người bán thẻ có thể không thuộc bộ phận Sales.
7. **ShowUp gửi Meta chỉ ở lúc bán thẻ.** Xác nhận tour thường làm sau vài ngày, gửi lúc đó sẽ sai giờ khách đến.
8. **Bỏ `convertPotentialCustomer`:** tạo lịch đã tự chuyển khách và ghi ngày chuyển đổi. `createAppointment` gửi Lead khi khách vừa thành tiềm năng.

## Risks / Trade-offs

- [Chọn Status thấp hơn mà hệ thống giữ lại, người dùng tưởng lỗi] → câu nhắc ngay dưới ô Status.
- [Đưa app lên trước khi chạy migration] → form CRM không còn chọn Đã đặt lịch nên khách mới đặt lịch sẽ kẹt ở Đang tư vấn. Phải chạy migration trước.

## Migration Plan

1. Chạy `20261216140000_auto_customer_stage.sql` (không sửa dữ liệu cũ) → `supabase/checks/money.sql`.
2. Deploy app.
3. Chủ dự án duyệt danh sách khách lệch (`supabase/checks/customer-stage.sql`) rồi mới chạy phần sửa ở cuối file đó.

Quay lại: chạy lại hàm và trigger cũ ở `20261117150000`, `20261119090000`; `drop trigger` ba trigger mới.
