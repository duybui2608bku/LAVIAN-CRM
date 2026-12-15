## Why

Khách đổi sang kỹ thuật khác sau khi bán thẻ (Ombre → Micro Hairstroke, Hairstroke 6D → 9D) thì app không có chỗ sửa dịch vụ và giá. Từ 12/12 đến 14/12/2026 có 5 thẻ như vậy (ALIS0100, 0106, 0110, 0115, 0119): thẻ hiện sai giá trị và công nợ, phải sửa tay trong DB.

Đề xuất cũ `card-sale-correction` có phần sửa dòng thẻ nhưng chỉ cho dòng chưa có tour thật. 4/5 thẻ trên đã có tour chốt lịch, chưa Master nào nhận, nên vẫn bị chặn. Phần đó chuyển sang đây và nới điều kiện; các phần khác của đề xuất cũ giữ nguyên.

## What Changes

- Nút **Đổi dịch vụ / giá** trên từng dòng dịch vụ của thẻ, quyền `cards.edit`.
- Sửa được đến khi Master nhận tour. Tour của dòng (dự kiến và chờ nhận) đổi dịch vụ theo, giữ ngày, giờ, ghi chú, ảnh.
- Chỉ đổi trong cùng nhóm và cùng loại (dịch vụ tạo tour hay không, plasma hay không) → lộ trình không đổi.
- Giảm giá không được làm Giá trị thẻ thấp hơn số đã nhận.
- Đổi dịch vụ khi tour đã tới ngày → hỏi "Khách đã làm dịch vụ cũ chưa?". Đã làm thì không cho đổi.
- Lịch sử thẻ ghi dịch vụ cũ → mới, giá cũ → mới.

Không làm: đổi sang nhóm khác (thêm rồi gỡ như hiện nay), đổi voucher, gửi Meta, tính upsale, sửa thẻ đã huỷ / đã hoàn / thẻ sheet.

## Capabilities

### New Capabilities

### Modified Capabilities
- `treatment-cards`: thêm luật đổi dịch vụ và giá của dòng thẻ.

## Impact

- Migration `20261215100000_card_item_change.sql`: RPC `update_treatment_card_item`, sửa `tours_card_guard`. Chạy TRƯỚC khi deploy.
- `app/(app)/cards/actions.ts`, `lib/cards.ts` (+ test), `components/cards/{card-drawer,edit-item-button}.tsx`, `messages/*.json`
