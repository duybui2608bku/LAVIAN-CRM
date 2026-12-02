# Tasks: tour-master-upsell

## 1. Database
- [x] 1.1 Migration `20261202140000_tour_master_upsell.sql`: gán `tour.upsell` cho technician, `treatment_cards_read` + policy INSERT upsell (idempotent)

## 2. Backend
- [x] 2.1 `lib/permissions.ts`: thêm `tour.upsell`; i18n `perm_upsell(_desc)`
- [x] 2.2 `CardMe` + `cardMe()`: `canUpsell`, `finance`
- [x] 2.3 `addCardItems`: cho `tour.upsell`; sync lộ trình bằng admin client khi không có `cards.edit`
- [x] 2.4 `types/card.ts`: items thêm `created_by`
- [x] 2.5 `tour/page.tsx`: tải thẻ + tour của thẻ cho tour trong trang

## 3. Frontend
- [x] 3.1 `tour-view.tsx`: icon hover mở `CardDrawer` (bảng admin + bảng/thẻ Master)
- [x] 3.2 `card-drawer.tsx`: ẩn phần tiền / lịch sử / hoàn / huỷ / in khi `!finance`; nút Thêm DV theo `canUpsell`; dòng Upsale kèm tên người bán

## 4. Kiểm chứng
- [x] 4.1 tsc + eslint + test
- [x] 4.2 Thử RLS trong transaction rollback (Master insert upsale OK, insert payment bị chặn)
- [x] 4.3 Chạy migration trên Supabase Lavian
- [ ] 4.4 Xem trên trình duyệt (tài khoản Master)
