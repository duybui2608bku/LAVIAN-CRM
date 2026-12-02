# Proposal: card-item-upsale

## Why

Khi bán thêm dịch vụ vào thẻ đã có sẵn, đó là **upsale** — cần ghi lại để phân biệt với DV bán ngay lúc tạo thẻ, và nhìn thẻ là biết DV nào được bán thêm.

## What Changes

- DB: `treatment_card_items.is_upsale boolean not null default false`. Backfill: DV tạo sau thẻ (`created_at > card.created_at`) = upsale.
- `addCardItems` (bán thêm DV vào thẻ có sẵn) ghi `is_upsale = true`. Bán thẻ mới (RPC `create_treatment_card`) giữ mặc định `false`.
- Danh sách DV trong thẻ (`card-drawer.tsx`): DV upsale có icon mũi tên lên (TrendingUp) + nhãn "Upsale" ở dòng phụ, kèm tooltip.

## Capabilities

### Modified Capabilities
- `treatment-cards`: đánh dấu và hiển thị DV upsale.

## Impact

- `supabase/migrations/20261202120000_card_item_upsale.sql`
- `types/card.ts`, `app/(app)/cards/actions.ts`, `components/cards/card-drawer.tsx`, `messages/{en,vi}.json`
