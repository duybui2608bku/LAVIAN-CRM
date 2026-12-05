# Tasks: voucher-sales-log-leadform-auth

## 1. Database
- [x] 1.1 Bảng `vouchers` + RLS (admin đọc) + backfill từ `customers`
- [x] 1.2 `check_card_voucher` đọc `vouchers`; khách đã dùng voucher → `voucher_used`
- [x] 1.3 RPC `issue_sales_voucher(p_customer_id)` (cards.edit)
- [x] 1.4 View `voucher_log` (security invoker)

## 2. Sales tạo voucher
- [x] 2.1 Action `issueSalesVoucher` + nút trong `CardItemsDrawer` (tự áp dụng)

## 3. Log admin
- [x] 3.1 Trang `/vouchers` (admin) + menu Quản trị + chặn ở proxy

## 4. Lead-form đăng nhập
- [x] 4.1 Client Supabase localStorage + màn đăng nhập trong lead-form
- [x] 4.2 Server action xác thực token; bỏ ô Telesales; staff = tài khoản
- [x] 4.3 Voucher Telesales ghi vào `vouchers` (created_by)

## 5. Kiểm chứng
- [x] 5.1 i18n vi/en/id, tsc + eslint + test
- [x] 5.2 Chạy migration trên Supabase
- [ ] 5.3 Xem trên trình duyệt / trong iframe SMAX
