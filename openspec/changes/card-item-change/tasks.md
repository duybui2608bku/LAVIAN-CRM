## 1. DB

- [x] 1.1 Migration: RPC `update_treatment_card_item`, `tours_card_guard` nhận cờ của RPC
- [x] 1.2 Thử trong giao dịch hoàn tác: Sales nâng cấp, giảm dưới số đã thu, Master đã nhận, khác nhóm, không có quyền

## 2. App

- [x] 2.1 `lib/cards.ts`: `swappable`, nhật ký đổi dịch vụ / giá (+ test)
- [x] 2.2 Action `updateCardItem`
- [x] 2.3 Nút và form trên dòng dịch vụ; i18n vi / en / id

## 3. Kiểm chứng

- [x] 3.1 typecheck, lint, test
- [x] 3.2 Chạy migration trên DB thật (chủ dự án), trước khi deploy
- [ ] 3.3 Thử trên trình duyệt bằng tài khoản Sales, máy tính và điện thoại
