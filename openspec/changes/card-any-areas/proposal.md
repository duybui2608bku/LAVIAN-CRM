## Why

Sales bán Hairstroke / Ombre… kèm DV Môi (Nano Lip, Collagen Lip…) trong 1 hoá đơn nhưng quy tắc "Thẻ Mày hoặc thẻ Môi" (chốt 2026-11-27) khoá nhóm Bibir / Lips Treatment — ngoại lệ VIP (2026-12-10) chỉ gỡ cho gói VIP. Người dùng chốt 2026-12-11: **mọi thẻ được bán cả 2 vùng**.

## What Changes

- Bỏ `areaTaken` (`lib/cards.ts`), khoá ở drawer bán thẻ / bán thêm, kiểm `areaMixed` ở server, lỗi `card_area_taken` + i18n `cards.error.areaTaken`.
- Trigger `treatment_card_items_group_guard` bỏ nhánh `card_area_taken` (và ngoại lệ VIP — thừa).
- Giữ "mỗi nhóm 1 DV tạo tour" (Hairstroke + Ombre vẫn chặn) và chặn thẻ huỷ / hoàn.
- Lộ trình dự kiến / tour đã tính riêng từng vùng trong 1 thẻ (như thẻ VIP) → không sửa.

## Impact

- Code: `lib/cards.ts`, `lib/cards.test.ts`, `app/(app)/cards/actions.ts`, `components/cards/card-items-drawer.tsx`, `messages/*.json`.
- DB: migration `20261211120000_card_any_areas.sql` — chạy trước khi deploy.
- Chốt lịch tour dự kiến vẫn theo tour dự kiến sớm nhất của cả thẻ (mày + môi chung 1 hàng chờ), như thẻ VIP hiện nay.
