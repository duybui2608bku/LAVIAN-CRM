## 1. DB

- [x] 1.1 Migration: RPC `split_treatment_card_prices`
- [x] 1.2 Thử trong giao dịch hoàn tác: chia đúng, dưới số đã thu, tăng tổng khi thêm, trùng nhóm, Master đã nhận, không có quyền

## 2. App

- [x] 2.1 `lib/cards.ts`: `splitPrices`, `cardSplitSchema` (+ test)
- [x] 2.2 Action `splitCardPrices`
- [x] 2.3 Nút và form Chia lại giá; chỉ đường từ Đổi dịch vụ / giá; i18n vi / en / id
- [x] 2.4 Kiến thức trợ lý

## 3. Kiểm chứng

- [x] 3.1 typecheck, lint, test
- [ ] 3.2 Chạy migration trên DB thật (chủ dự án), trước khi deploy
- [ ] 3.3 Thử trên trình duyệt bằng tài khoản Sales, máy tính và điện thoại
