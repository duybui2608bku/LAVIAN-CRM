## Why

- CRM mới gửi `Lead` + `Schedule` lên dataset Meta "LAVIAN CRM Offline - GOMI 01" → Ads Manager chỉ thấy khách tiềm năng / đặt lịch, không biết QC nào mang về khách **đến spa** và **mua thẻ** (doanh thu).
- Docs Conversions API offline: mọi sự kiện offline gửi `action_source: physical_store`, bỏ trùng theo `custom_data.order_id`; Purchase cần `value` + `currency`.

## What Changes

- **ShowUp (sự kiện tùy chỉnh — khách đến):** lịch hẹn chuyển từ chưa đến (Chờ / Đổi lịch / Huỷ) sang Đã đến / Đang thực hiện / Đã thực hiện → gửi `ShowUp` (`order_id` = `showup-<appointmentId>`). Tạo lịch đã ở trạng thái đến (khách walk-in) cũng gửi.
- **Purchase (mua thẻ liệu trình):** bán thẻ → `Purchase` với `value` = tổng giá bán các DV, `currency` = `IDR`, `order_id` = `purchase-<cardId>`. Bán thêm DV vào thẻ → 1 `Purchase` nữa, `value` = tổng giá DV thêm, `order_id` = `purchase-<id DV đầu tiên vừa thêm>`.
- Giữ nguyên `Lead` / `Schedule`, cùng `user_data` (SĐT, tên, vùng, nước, mã khách — SHA-256), chạy nền `after()`, lỗi chỉ log, thiếu env / khách không SĐT → bỏ qua.
- Dùng chung 1 hàm đọc thông tin khách (SĐT, tên, vùng) để gửi từ màn Thẻ / Lịch hẹn.

## Non-goals

- Không gửi đặt cọc (cọc trừ vào thẻ → đã nằm trong Purchase, tránh đếm tiền 2 lần).
- Không gửi từng lần thu tiền, hoàn tiền, huỷ thẻ, xoá DV — Meta không nhận giá trị âm / không sửa được sự kiện đã gửi.
- Không đổi DB, không UI, không gửi lại khi Meta lỗi. Đường đổi trạng thái lịch nằm trong trigger DB (Master nhận tour) không gửi.

## Impact

- `lib/meta-capi.ts` (+ test): thêm `ShowUp`, `Purchase` (value/currency); `lib/meta-customer.ts` (đọc khách gửi Meta).
- `app/(app)/cards/actions.ts` (`createCard`, `addCardItems`), `app/(app)/appointments/actions.ts` (`createAppointment`, `patchAppointment`).
- Ads Manager: Purchase offline có cột sẵn ("Lượt mua offline", "Giá trị chuyển đổi mua offline"); `ShowUp` cần tạo **Chuyển đổi tùy chỉnh** trên Events Manager mới thành cột.
