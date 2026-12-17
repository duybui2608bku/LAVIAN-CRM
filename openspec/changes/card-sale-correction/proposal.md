## Why

Bán nhầm giá hoặc nhầm dịch vụ thì không sửa được. Nhân viên phải thêm dòng mới rồi xoá dòng cũ, gây một chuỗi sai (đã kiểm trên mã và DB 12/12/2026):

- `addCardItems` luôn gắn `is_upsale` → 6 thẻ có toàn bộ tiền là "bán thêm": 36.000.000 / 43.800.000 Rp trên `/upsells` là giả. `net_price` bỏ qua dòng upsale nên voucher cũng chia sai.
- Xoá dòng thì mất tour dự kiến; dòng thêm lại không có mốc nên `planRoadmap` bỏ qua trong im lặng → 3 thẻ mày (15.500.000 Rp) và 1 thẻ bán thêm môi không có tour nào.
- Mỗi lần thêm có thể gửi thêm 1 Purchase lên Meta.
- Xoá dịch vụ của thẻ đã thu đủ → hiện "phải hoàn khách" nhưng form thu/hoàn chỉ hiện khi còn nợ (`due > 0`).

Cùng khu vực:

- Thẻ báo "Hoàn thành" khi đủ tour được **tạo**, kể cả tour chưa ai làm → gợi ý hoàn tiền ra 0.
- Thẻ 2 vùng (cho phép từ 11/12): `confirmPlannedTour` chỉ cho chốt tour sớm nhất của cả thẻ, vùng kia bị kẹt.
- `createCard`: thẻ đã tạo nhưng lập lộ trình lỗi → báo thất bại, bấm lại thì báo lịch đã có thẻ.
- Sales nhập được khoản thu **âm** không cần duyệt, vòng qua quy trình duyệt hoàn (0 lần dùng tới nay).
- 82/82 dòng dịch vụ chính bán với 1 buổi → hết buổi ngay, CSKH không bao giờ được nhắc Dặm.

## What Changes

- Sửa dịch vụ / giá của dòng thẻ: đã tách sang change `card-item-change` (15/12/2026).
- Xoá dịch vụ: cùng điều kiện giá trị như trên; muốn giảm nữa thì hoàn tiền trước.
- Bán thêm vùng chưa có tour → lộ trình bắt đầu từ hôm nay.
- Form thu/hoàn hiện khi công nợ khác 0. Số âm chỉ admin, chặn cả ở DB. **BREAKING** với quyết định 30/11.
- "Đã làm" = tour có Master và ngày ≤ hôm nay; đếm tour đã tạo chỉ còn dùng để chặn vượt số buổi.
- Chốt tour dự kiến xét theo từng vùng.
- Bán thẻ: lộ trình lỗi → vẫn báo bán thành công, kèm cảnh báo "chưa lập được lộ trình".
- `services.default_sessions`: số buổi điền sẵn khi bán, sếp đặt theo dịch vụ.
- Dọn cờ upsale cho các dòng sửa thẻ cũ, lập lại lộ trình cho 4 thẻ bị mất.

## Capabilities

### New Capabilities
- `card-sale-correction`: sửa thẻ bán nhầm mà không làm sai upsale, lộ trình, tiền.

### Modified Capabilities

## Impact

- Migration: RPC `update_treatment_card_item`, sửa `delete_treatment_card_item`, `treatment_card_payments_guard`, cột `services.default_sessions`; script dữ liệu chạy 1 lần.
- `app/(app)/{cards,tour,services}/actions.ts`, `lib/{cards,roadmap-sync}.ts`, `components/cards/{card-drawer,card-items-drawer}.tsx`, `components/services/services-manager.tsx`, `messages/*.json`
- Số trên `/upsells` giảm sau khi dọn → báo sếp trước.
