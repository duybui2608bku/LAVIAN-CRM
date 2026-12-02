# Tasks: lead-voucher

## 1. Database
- [x] 1.1 Migration `20261202150000_lead_voucher.sql` (cột, index, `check_card_voucher`, `create_treatment_card` + `p_voucher`, guard thu tiền)

## 2. Backend
- [x] 2.1 Lead-form: sinh mã khi tạo, trả về form; `checkLeadCustomer` trả mã còn hạn hôm nay
- [x] 2.2 `cardMoney` trừ `voucher_amount`; `CARD_FIELDS`, Customer 360 select thêm cột
- [x] 2.3 `createCard` nhận `voucher`; action `checkCardVoucher`

## 3. Frontend
- [x] 3.1 Lead-form hiện mã voucher (copy)
- [x] 3.2 Drawer bán thẻ: ô voucher + dòng giảm; drawer thẻ + bản in hiện voucher
- [x] 3.3 i18n vi, en

## 4. Kiểm chứng
- [x] 4.1 tsc + eslint + test
- [x] 4.2 Chạy migration (người dùng)
- [ ] 4.3 Xem tay trên trình duyệt
