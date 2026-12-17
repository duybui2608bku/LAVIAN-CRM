# Tasks: upsell-sales-split

## 1. Database
- [x] 1.1 Migration `20261202160000_upsell_sales_split.sql`: cột `shared_sales_id` + check upsale + index + policy INSERT upsell kiểm Sales (idempotent)

## 2. Backend
- [x] 2.1 `types/card.ts`: `shared_sales_id` trong `CardItem` + `CARD_FIELDS`
- [x] 2.2 `addCardItems(cardId, items, sendMeta, sharedSalesId)`: kiểm Sales, ghi cột

## 3. Frontend
- [x] 3.1 `CardItemsDrawer`: prop `salesOptions` → ô chọn Sales chia tour
- [x] 3.2 `card-drawer.tsx`: Master bán thêm → truyền option Sales; dòng Upsale hiện Sales chia tour
- [x] 3.3 Trang `/upsells` + menu + i18n

## 4. Kiểm chứng
- [x] 4.1 tsc + eslint + test
- [x] 4.2 Chạy migration trên Lavian (2026-12-02, qua Supabase MCP)
