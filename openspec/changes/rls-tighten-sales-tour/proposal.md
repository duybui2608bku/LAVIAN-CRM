## Why

RLS của `customers`, `clinic_appointments`, `tours` rộng hơn server action (nhật ký 02/12 đã nêu, vẫn mở). Người có tài khoản gọi thẳng REST bằng token của mình làm được việc UI không cho. Đã kiểm policy, grant, trigger trên DB 12/12; chưa thấy dấu hiệu bị lợi dụng, nhưng `customers` không có nhật ký nên không loại trừ được.

- `customers_update` nhận cả `customers.view` và `cards.edit` → sửa được mọi cột, gồm tiền cọc (tăng cọc → "đã thu" và hoa hồng tăng khống) và người phụ trách.
- `customers_delete` nhận `appointments.edit` → Telesales, Sales, CSKH xoá cứng được khách chưa có lịch/thẻ, không vết.
- `clinic_appointments_write` không phân biệt ai đặt trạng thái "đến" và ai được xoá.
- `tours_staff_guard` không khoá Loại tour → Master đổi Dặm (3%) thành Làm mới (7%).

## What Changes

- `customers`: sửa trực tiếp chỉ còn `customers.edit`; địa chỉ và ghi chú đi qua RPC tự kiểm quyền; thu hồi DELETE của `authenticated` (gỡ khách tạo dở chạy phía server).
- Nhật ký thay đổi cọc, người phụ trách, Sales, giai đoạn, người giới thiệu, xoá mềm của khách — dùng lại `card_audit_log`.
- `clinic_appointments`: trigger kiểm ai được đặt "đến" và ai được xoá mềm, cùng luật với app.
- `tours`: người không phải admin không đổi được Loại, số lần, cờ dự kiến; trả tour không kèm thay đổi khác.
- Ghi chú: DB tự đóng dấu người ghi + giờ, chỉ người ghi hoặc admin xoá.
- Khoá tài khoản → cấm luôn ở Auth; người duyệt nghỉ phép phải đang hoạt động.
- Bỏ lưu mật khẩu dạng chữ trong localStorage, chỉ nhớ email.
- Header bảo mật (`frame-ancestors`, `nosniff`, `Referrer-Policy`); `/lead-form` chỉ cho domain SMAX nhúng và chỉ nhận tin từ domain đó.
- Dọn quyền mặc định: `pancake_ad_lookups`, bucket `images`, default privileges.

## Capabilities

### New Capabilities
- `data-access-guards`: DB tự chặn những gì app không cho, và ghi vết thay đổi nhạy cảm của khách.

### Modified Capabilities

## Impact

- 1 migration (thử trong transaction rollback với từng vai trò trước khi chạy)
- `app/(app)/{customers,appointments,tour,users}/actions.ts`, `app/lead-form/actions.ts`, `lib/notes.ts`, `components/auth/login-form.tsx`, `components/lead-form/lead-form.tsx`, `next.config.ts`
