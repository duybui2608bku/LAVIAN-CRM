# Tasks: lead-voucher-late-300k

## 1. Backend
- [x] 1.1 Migration `check_card_voucher`: 500k trong ngày phát, 300k sau đó (bỏ `voucher_expired`)
- [x] 1.2 `generateLeadVoucher`: mọi Telesales; đã có mã → trả mã cũ

## 2. Frontend
- [x] 2.1 `voucherAmount()` dùng chung + test
- [x] 2.2 Lead-form: bỏ giới hạn Leader; luôn hiện mã đã có
- [x] 2.3 Ảnh e-voucher 300k "Transport allowance · Valid any time"
- [x] 2.4 i18n vi, en, id

## 3. Kiểm chứng
- [x] 3.1 tsc + eslint + test
- [x] 3.2 Chạy migration trên Supabase
