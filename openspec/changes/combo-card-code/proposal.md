## Why

Mã thẻ lấy theo dịch vụ giá cao nhất, nên thẻ bán cả mày lẫn môi mang mã ALIS… hoặc BIBIR…. Nhìn danh sách không biết thẻ nào là combo.

## What Changes

- Thẻ có dịch vụ nhóm Alis **và** dịch vụ nhóm Bibir là combo, mã bắt đầu bằng **CB** (chủ dự án chốt 25/12/2026). Laser, mực, dưỡng môi, eyeliner không làm thẻ thành combo; VIP bán không kèm môi cũng không.
- Bán thêm môi hoặc mày vào thẻ → mã đổi sang CB. Gỡ dịch vụ làm thẻ hết là combo → về mã theo dịch vụ chính. Số thẻ không đổi.
- Thẻ combo đã bán đổi mã luôn. Lịch sử thẻ ghi mã cũ → mã mới để đối chiếu bản in của khách.

Không làm: đổi mã thẻ từ sheet (SH…) và thẻ đã huỷ / đã hoàn (đang khoá); đổi mã thẻ không phải combo; nội dung thông báo cũ.

## Capabilities

### New Capabilities

### Modified Capabilities
- `treatment-cards`: thêm luật đặt mã thẻ.

## Impact

- Migration `20261225190000_combo_card_code.sql`.
- `lib/cards.ts` (`auditEntries`), `messages/*.json`, `lib/assistant-knowledge.ts`.
