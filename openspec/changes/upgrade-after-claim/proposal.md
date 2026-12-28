## Why

Khách nâng cấp dịch vụ ngay trong buổi làm, lúc Master đã nhận tour. CRM khoá đổi dịch vụ từ khi Master nhận tour nên Sales không sửa được hoá đơn. Riêng 28/12/2026 có 3 thẻ phải sửa tay trong DB (ALIS0095, CB0331, ALIS0330).

## What Changes

- Master đã nhận tour nhưng quản trị viên chưa xác nhận: vẫn đổi được dịch vụ, với điều kiện là sang dịch vụ khác và giá cao hơn giá cũ. Tour đổi dịch vụ theo, giữ Master, ngày, ảnh, ghi chú.
- Tour đã xác nhận: khoá như cũ, báo lỗi riêng.
- Tour đã tới ngày thì vẫn hỏi "Khách đã làm dịch vụ cũ chưa?" như trước, nay hỏi cả khi Master đã nhận.

**Không làm:** giảm giá, hoặc chỉ sửa giá, sau khi Master nhận tour; đổi sang nhóm khác.

## Capabilities

### Modified Capabilities
- `treatment-cards`: nới luật đổi dịch vụ sau khi Master nhận tour.

## Impact

- Migration `20261228100000_upgrade_after_claim.sql` (RPC `update_treatment_card_item`). Chạy TRƯỚC khi deploy; mã cũ vẫn chạy bình thường với RPC mới.
- `components/cards/edit-item-button.tsx`, `app/(app)/cards/actions.ts`, `messages/*.json`, `lib/assistant-knowledge.ts`.
- Công Master tính theo giá dịch vụ nên tăng theo giá mới.
