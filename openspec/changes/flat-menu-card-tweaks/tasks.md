# Tasks: flat-menu-card-tweaks

## 1. Frontend
- [x] 1.1 `app-shell.tsx`: menu desktop phẳng (dùng `flatten` sẵn có), bỏ logic menu con
- [x] 1.2 `upsells-view.tsx`: `Tag` thô → `StatusTag`
- [x] 1.3 `card-items-drawer.tsx`: checkbox Purchase đọc/ghi localStorage (try/catch), đóng drawer không reset
- [x] 1.4 `OpenIcon` chuyển sang `components/common/cells.tsx`; `cards-view.tsx` bỏ `onRow`, icon ở ô Mã thẻ, `rowClassName="group"`
- [x] 1.5 `card-drawer.tsx` `MoneyStats`: dòng Tổng DV + Voucher khi `voucher_amount > 0`

## 2. Kiểm chứng
- [x] 2.1 tsc + eslint + test
- [ ] 2.2 Xem trên trình duyệt
