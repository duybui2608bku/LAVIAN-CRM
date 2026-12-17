## Why

- Quảng cáo Meta (tài khoản GOMI 01) chưa biết khách nào từ QC thành khách tiềm năng / đặt lịch → không đo và không tối ưu được theo kết quả thật trong CRM.
- Đã có dataset `LAVIAN CRM Offline - GOMI 01` (`1542829802240028`) + token Conversions API (đã gửi thử 1 event test thành công). Chỉ cần CRM gửi sự kiện.

## What Changes

- **Lead (khách tiềm năng):** form SMAX tạo khách có SĐT → gửi event `Lead`. Cập nhật khách trước đó chưa có SĐT (IG) nay có SĐT → gửi `Lead`. Không phân biệt kênh IG / WA.
- **Schedule (đặt lịch):** mỗi lần tạo lịch hẹn (form SMAX lúc tạo / cập nhật, nút tạo lịch ở `/appointments`) → gửi event `Schedule`.
- Dữ liệu gửi (SHA-256, trường nào có mới gửi, chuẩn hoá theo docs Meta "Customer Information Parameters"): SĐT dạng `62…` (bỏ mọi số 0 đầu, `00<mã nước>` → `<mã nước>`), tên / họ (chữ thường, bỏ dấu câu + khoảng trắng, giữ chữ có dấu UTF-8), thành phố / tỉnh (từ `region_code`), nước `id` (chỉ khi SĐT Indonesia — số nước ngoài bỏ trống), mã khách CRM (`external_id`); `event_id` = `lead-<customerId>` / `schedule-<appointmentId>`, gửi kèm `custom_data.order_id` = cùng giá trị (sự kiện offline bỏ trùng theo `order_id`); `action_source: physical_store` (giá trị "chat" bị Meta xếp kênh web → không lên các cột "… offline" trong Ads Manager).
- Gửi nền sau khi trả kết quả (`after()`), lỗi Meta chỉ ghi log, không chặn lưu khách / lịch. Thiếu env `META_DATASET_ID` / `META_CAPI_TOKEN` → bỏ qua.

## Non-goals

- Không gửi theo danh tính IG (IGSID) — IG đang gắn dataset của BM chết.
- Không thêm cột DB đánh dấu đã gửi, không UI, không gửi lại khi Meta lỗi.

## Impact

- Mới: `lib/meta-capi.ts` (+ `lib/meta-capi.test.ts`)
- `app/lead-form/actions.ts`, `app/(app)/appointments/actions.ts`
- Env: `META_DATASET_ID`, `META_CAPI_TOKEN` (`.env.example`; phải đặt thêm trên môi trường deploy)
