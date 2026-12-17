## Why

Trang Phân quyền mới có 4 bộ phận (Telesales, Trưởng nhóm Telesales, Master, Sales). Người dùng cần thêm **Master Leader**, **Sales Leader**, **Chăm sóc khách hàng (CSKH)** và gán quyền đúng với cách code đang phân xử từng bộ phận.

## Nguyên tắc (rút từ code hiện có)

Code có 2 kiểu kiểm tra bộ phận ngoài bảng quyền:

1. **"Là người làm" (họ bộ phận)** — ai được chọn làm Sales / Master trên lịch hẹn, thẻ, tour, người thực hiện; ai nhận thông báo "khách đến chưa có Sales"; ai được xác nhận Show-up. Leader **thuộc họ** bộ phận gốc: `SALES_DEPARTMENTS = sales, sales_leader`, `TECHNICIAN_DEPARTMENTS = technician, technician_leader`.
2. **"Chỉ của mình"** — Master chỉ thấy / sửa tour mình nhận, nhận tour trống, giao diện điện thoại + tiền VND, 360° chỉ lịch của mình. Chỉ áp cho `technician` đúng nghĩa; **Master Leader thấy cả đội** (bảng tour như CSKH/admin, không bấm nhận tour).

## Quyền mặc định (SQL, admin chỉnh tiếp được ở /users → Phân quyền)

| Bộ phận | Quyền |
|---|---|
| Master Leader `technician_leader` | Tour: xem, sửa, xoá, bán thêm DV |
| Sales Leader `sales_leader` | Khách hàng: xem · Bán hàng: xem, sửa, xoá · Thẻ: xem, sửa · Dịch vụ: xem |
| CSKH `customer_care` | Khách hàng: xem, sửa · Bán hàng: sửa (đặt lịch tái khám) · Dịch vụ: xem · Chăm sóc KH: xem, sửa |

Hồ sơ 360°: Master Leader như Master nhưng thấy mọi lịch hẹn; Sales Leader như Sales; CSKH như Telesales (không tiền, không ảnh trước/sau — DB `can_access_ba_photos` chặn cả `customer_care`).

## What Changes

- Migration: thêm 3 giá trị enum `user_department` (file riêng), seed `department_permissions`, sửa hàm DB so bộ phận theo họ (`tours_staff_guard` giữ `technician`; `notify_appointment_change` báo cả Sales Leader; policy `treatment_card_items_upsell` cho Sales Leader làm Sales chia; `can_access_ba_photos` chặn CSKH).
- Code: `types/user.ts` (DEPARTMENTS + 2 họ), thay so sánh `"sales"`/`"technician"` dạng "là người làm" bằng họ; nhãn i18n + icon trang Phân quyền.

## Impact

`types/user.ts`, `lib/appointments.ts`, `lib/customer-360.ts`, `app/(app)/appointments/actions.ts`, `app/(app)/cards/actions.ts`, `app/(app)/tour/actions.ts`, `app/(app)/customers/customer-360-actions.ts`, `components/{appointments/appointment-drawer,cards/card-drawer,tour/tour-drawer,tour/tour-view,users/permissions-editor}.tsx`, `messages/{vi,en}.json`, `supabase/migrations/20261204100000_*`, `20261204100100_*`.
