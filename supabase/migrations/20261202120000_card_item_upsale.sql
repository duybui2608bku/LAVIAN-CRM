-- ============================================================================
-- Upsale: đánh dấu DV bán thêm vào thẻ đã có sẵn (treatment_card_items.is_upsale).
-- Chạy sau 20261122100000_treatment_cards.sql. Chạy lại an toàn.
--   - DV bán lúc tạo thẻ (RPC create_treatment_card) giữ mặc định false.
--   - DV bán thêm (server action addCardItems) ghi true.
--   - Backfill: DV tạo sau thẻ (khác transaction tạo thẻ) = upsale.
-- ============================================================================

alter table public.treatment_card_items
  add column if not exists is_upsale boolean not null default false;

comment on column public.treatment_card_items.is_upsale is
  'true = DV bán thêm (upsale) vào thẻ đã có sẵn; false = bán lúc tạo thẻ';

update public.treatment_card_items i
set is_upsale = true
from public.treatment_cards c
where c.id = i.card_id
  and i.created_at > c.created_at
  and not i.is_upsale;
