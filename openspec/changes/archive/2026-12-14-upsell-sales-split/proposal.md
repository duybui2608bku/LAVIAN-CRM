# Proposal: upsell-sales-split

## Why

Master bán thêm DV (upsale) từ trang Tour thường có Sales hỗ trợ tư vấn → cần ghi **Sales chia tour** cùng Master. Master và Sales cũng cần tự xem lại các lần upsale của mình (không phải hỏi admin).

## What Changes

- Cột mới `treatment_card_items.shared_sales_id` (nullable, → `profiles`): Sales chia tour của DV upsale. Chỉ được có khi `is_upsale`, phải là user bộ phận `sales`.
- Drawer "Thêm dịch vụ" khi Master bán thêm (người không có `cards.edit`): ô chọn **Sales chia tour** (tuỳ chọn, chỉ Sales đang hoạt động).
- `addCardItems` nhận `sharedSalesId` (server kiểm tra là Sales); dòng DV Upsale hiện "Người bán · Sales chia tour".
- Trang mới **Lịch sử upsale** `/upsells` (menu, cho ai có `cards.edit` hoặc `tour.upsell`): DV upsale mà mình là người bán hoặc Sales chia tour (admin thấy tất cả), lọc theo tháng; cột Ngày · Khách · Mã thẻ · DV · Giá · Người bán · Sales chia tour · Trạng thái (Hoàn / Thẻ huỷ) + tổng tiền.
- Chưa tính tỷ lệ chia hoa hồng — chỉ ghi nhận người chia.

## Capabilities

### Modified Capabilities
- `treatment-cards`: DV upsale ghi Sales chia tour; trang lịch sử upsale.

## Impact

- `supabase/migrations/20261202160000_upsell_sales_split.sql`
- `types/card.ts`, `app/(app)/cards/actions.ts`, `components/cards/{card-drawer,card-items-drawer}.tsx`
- Mới: `app/(app)/upsells/page.tsx`, `components/upsells/upsells-view.tsx`; menu `components/layout/app-shell.tsx`; `messages/{vi,en,id}.json`
