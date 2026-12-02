# Proposal: tour-master-upsell

## Why

Master làm tour cần biết tour thuộc **thẻ liệu trình** nào và có thể **bán thêm dịch vụ** ngay khi khách đang ở ghế. Nhưng Master không được đụng tiền của thẻ (thu tiền, hoàn, huỷ). Cần biết DV bán thêm do **ai** bán.

## What Changes

- Quyền mới `tour.upsell` ("Bán thêm DV") trong module Tour; migration gán cho bộ phận Master (`technician`).
- Trang Tour: tour gắn thẻ có icon (hiện khi hover dòng, máy cảm ứng luôn hiện) mở `CardDrawer` của thẻ đó.
- `CardDrawer` cho người chỉ có `tour.upsell` (không có quyền `cards.*`): xem mã thẻ, DV (giá từng DV), lộ trình tour; nút **Thêm dịch vụ**. Ẩn Giá trị / Đã thu / Công nợ, Thanh toán, Lịch sử thao tác, Hoàn / Huỷ / In thẻ, sửa số buổi / xoá DV / tạo tour.
- Dòng DV upsale hiện tên người bán (`treatment_card_items.created_by`) cho mọi người xem thẻ.
- `addCardItems` nhận `cards.edit` HOẶC `tour.upsell`; tính lại lộ trình dự kiến bằng client server (secret key) khi người gọi không có `cards.edit` (trigger `tours_staff_guard` không cho Master sửa tour dự kiến chưa có Master).
- RLS: `treatment_cards_read` thêm `tour.upsell`; policy INSERT mới trên `treatment_card_items` cho `tour.upsell` (chỉ `is_upsale = true`, `created_by = auth.uid()`, không có cột hoàn). Thanh toán / hoàn / huỷ giữ nguyên (cần `cards.edit` / admin).

## Capabilities

### Modified Capabilities
- `treatment-cards`: Master xem thẻ của tour + bán thêm DV, ghi người bán.

## Impact

- `supabase/migrations/20261202140000_tour_master_upsell.sql`
- `lib/permissions.ts`, `messages/{vi,en}.json`, `types/card.ts`, `app/(app)/cards/{actions,data}.ts`, `app/(app)/tour/page.tsx`, `components/tour/tour-view.tsx`, `components/cards/card-drawer.tsx`
