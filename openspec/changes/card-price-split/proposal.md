## Why

Gói bán chung một giá (VIP mày + Nano Lip 11.000.000) hay bị nhập hết tiền vào một dòng, thiếu dòng còn lại. Thẻ đã thu đủ thì không sửa được bằng nút Đổi dịch vụ / giá: hạ một dòng làm Giá trị thẻ thấp hơn số đã thu, dù tổng cuối không đổi. Cách vòng là thêm dịch vụ trước rồi hạ giá, nhưng dịch vụ thêm bị tính Upsale và Meta nhận thừa một đơn.

## What Changes

- Nút **Chia lại giá** trên thẻ, quyền `cards.edit`: sửa giá nhiều dòng và thêm dịch vụ còn thiếu trong một lần lưu.
- Chỉ kiểm tra tổng cuối: giảm tổng thì Giá trị thẻ không thấp hơn số đã thu.
- Dịch vụ thêm ở đây là phần của gói đã bán: không tính Upsale, không gửi Meta. Vì vậy khi có thêm dịch vụ, tổng không được tăng; bán thêm thật thì dùng Thêm dịch vụ.
- Dòng có tour Master đã nhận thì khoá giá, các dòng khác vẫn sửa được.
- Ô Đổi dịch vụ / giá báo giá thấp hơn số đã thu thì chỉ luôn sang Chia lại giá.

Không làm: đổi dịch vụ của dòng có sẵn, đổi số buổi, đổi voucher ở màn hình này (đã có chỗ riêng).

## Capabilities

### New Capabilities

### Modified Capabilities
- `treatment-cards`: thêm luật chia lại giá các dòng của thẻ.

## Impact

- Migration `20261226100000_card_price_split.sql`: RPC `split_treatment_card_prices`. Chạy TRƯỚC khi deploy.
- `lib/cards.ts` (+ test), `app/(app)/cards/actions.ts`, `components/cards/{split-price-button,edit-item-button,card-drawer}.tsx`, `messages/*.json`, `lib/assistant-knowledge.ts`
