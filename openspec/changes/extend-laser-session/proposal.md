## Why

Gói "Laser Removal (full treatment)" là gói làm tới khi sạch mực, nhưng thẻ nào cũng nhập 1 buổi. Khách tới làm laser lần 2 thì Sales không tạo được tour, phải nhờ quản trị viên (nhân viên báo, 28/12/2026). Nút "Còn mực +1 buổi" trên thẻ đã có nhưng Sales không biết dùng.

## What Changes

- Cửa sổ Tạo tour: dòng laser "full treatment" đã hết buổi vẫn chọn được, kể cả khi không phải quản trị viên. Tạo tour thì số buổi của dòng đó tự tăng thêm 1.
- Quản trị viên tạo tour ở dòng này cũng tự tăng số buổi, không còn cảnh đã dùng 2/1.

**Không làm:** "Laser Removal (once)" và các dịch vụ khác vẫn như cũ, hết buổi thì chỉ quản trị viên tạo thêm. Không đổi giá, công nợ, công Master.

## Capabilities

### New Capabilities
- `laser-session-extend`: tự cộng buổi khi tạo tour laser tiếp theo của gói full treatment.

## Impact

- `lib/cards.ts`, `app/(app)/cards/actions.ts` (`createCardTours`), `components/cards/card-drawer.tsx`, `messages/*.json`, `lib/assistant-knowledge.ts`. Không có migration.
