## 1. DB

- [x] 1.1 Migration: hàm tính Status, trigger trên `customers`, trigger lịch, bán thẻ, xác nhận tour
- [x] 1.2 Thử mọi kịch bản ở spec trong transaction tự huỷ
- [x] 1.3 `supabase/checks/customer-stage.sql`: danh sách khách lệch + phần sửa sau khi duyệt

## 2. App

- [x] 2.1 `lib/customer-options.ts`: mức Status, Status tự động, cọc bắt buộc (+ test)
- [x] 2.2 Form khách: bớt lựa chọn, câu nhắc, ô Tiền cọc
- [x] 2.3 Lead-form: tự chuyển Status theo ngày hẹn và tiền cọc; server kiểm lại
- [x] 2.4 Bỏ `convertPotentialCustomer`; `createAppointment` gửi Lead; bán thẻ gửi ShowUp
- [x] 2.5 i18n vi / en / id

## 3. Kiểm chứng

- [x] 3.1 typecheck, lint, test
- [ ] 3.2 Chạy migration trên DB thật, `checks/money.sql` sạch
- [ ] 3.3 Chủ dự án duyệt danh sách khách lệch, chạy phần sửa
- [ ] 3.4 Thử trên trình duyệt bằng tài khoản Telesales
