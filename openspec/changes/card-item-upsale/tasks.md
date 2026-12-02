# Tasks: card-item-upsale

## 1. Database

- [x] 1.1 Migration `20261202120000_card_item_upsale.sql`: cột `is_upsale` + backfill (idempotent)

## 2. Backend

- [x] 2.1 `types/card.ts`: `CardItem.is_upsale` + thêm vào `CARD_FIELDS`
- [x] 2.2 `addCardItems` insert `is_upsale: true`

## 3. Frontend

- [x] 3.1 `card-drawer.tsx`: icon TrendingUp + nhãn Upsale ở dòng phụ DV upsale
- [x] 3.2 i18n `cards.upsale`, `cards.upsaleHint` (en, vi)

## 4. Kiểm chứng

- [x] 4.1 `tsc --noEmit` sạch
- [x] 4.2 Chạy migration trên Supabase
- [ ] 4.3 Xem tay drawer thẻ
