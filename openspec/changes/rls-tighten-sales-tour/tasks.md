## 1. App trước

- [x] 1.1 RPC `set_customer_address`; `append_notes`/`remove_note` definer tự kiểm quyền (migration phần 1, không phá luồng cũ) — `20261212150000_data_guards_part1.sql`, đã chạy trên DB thật 12/12
- [x] 1.2 Chuyển `patchCustomerAddress` sang RPC; gỡ khách tạo dở bằng admin client
- [x] 1.3 `setUserStatus` gọi ban/unban Auth; `can_review_leave()` + `updateMyProfile` kiểm active
- [x] 1.4 Login chỉ nhớ email, xoá khoá cũ

## 2. Siết DB (sau khi 1 đã deploy)

- [x] 2.1 Migration phần 2: policy `customers_update/delete`, trigger lịch hẹn, `tours_staff_guard`, audit khách, dọn quyền thừa — `20261212160000_data_guards_part2.sql`, đã chạy trên DB thật 12/12 sau khi app lên production
- [x] 2.2 Kịch bản `begin … rollback` cho Telesales, Leader, Sales, Master, CSKH: thao tác hợp lệ vẫn chạy, thao tác trong spec bị chặn — đã thử trên DB thật 12/12 trong giao dịch tự huỷ

## 3. Header

- [ ] 3.1 `headers()` ở `next.config.ts`; `/lead-form` report-only → lấy domain SMAX → chặn; `onMessage` kiểm `event.origin` — đang report-only; còn mở form thật trong SMAX để lấy domain rồi mới chặn

## 4. Kiểm chứng

- [ ] 4.1 tsc + eslint + test; thử lead-form thật trong iframe SMAX — tsc, eslint, test, build đạt; chưa thử lead-form thật trong SMAX
