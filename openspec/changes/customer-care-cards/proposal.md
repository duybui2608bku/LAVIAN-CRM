## Why

Sếp muốn tách bạch **Chăm sóc khách hàng (CSKH)** khỏi việc bán / tư vấn. Hiện việc chăm sóc khách thẻ liệu trình nằm lẫn trong menu **Khách hàng** (mục "Đến hạn liệu trình", chỉ nhắc kiểm tra laser / dặm), còn **hỏi thăm khách sau khi làm tour** chưa có ở đâu — Telesales tự nhớ. Sau tour Laser / Plasma nhân viên cũng không thấy ngay **tour tiếp theo** (Làm mới / Laser tiếp) là ngày nào.

Bước đầu: CSKH cho **khách thẻ liệu trình**, có menu riêng. Người làm vẫn là **Telesales phụ trách khách** (chưa lập bộ phận CSKH mới).

Sếp chốt (2026-12-02):
1. Hỏi thăm **không quy định mốc ngày** — chỉ cần biết **khách nào cần hỏi thăm**.
2. Sau tour Laser / Plasma nhân viên cần thấy **ngày Làm mới tiếp theo / tour tiếp theo**.
3. Đánh dấu "Đã hỏi thăm" **phải hoàn tác được**.

## What Changes

- **Menu mới "Chăm sóc khách hàng"** (cấp 1, ngay dưới Khách hàng) → mục con **"Thẻ liệu trình"** (`/care/cards`). Sau này thêm mục con khác vào cùng menu.
- **Bỏ "Đến hạn liệu trình" khỏi menu Khách hàng**; `/customers/journey` chuyển hướng sang `/care/cards` (link / thông báo cũ vẫn mở được).
- **Quyền mới `care.view` / `care.edit`** (module "Chăm sóc khách hàng" ở trang Phân quyền). Migration cấp sẵn cho `telesales` + `telesales_leader`, không đụng quyền khác.
- **Trang CSKH thẻ liệu trình** = 1 danh sách việc, 2 loại:
  1. **Cần hỏi thăm (mới)** — mỗi khách có **tour đã làm** (tour thật, đã có Master, ngày tour ≤ hôm nay) **sau lần hỏi thăm gần nhất** → 1 dòng / khách, hiện tour vừa làm (ngày · Loại · DV · Master), số tour chưa hỏi thăm, đã chờ bao nhiêu ngày. Không có mốc 1 / 7 ngày: làm tour xong là vào danh sách, hỏi thăm xong là ra.
  2. **Đến hạn liệu trình** (giữ nguyên logic `journeyDue`): kiểm tra Laser / Plasma, Dặm — tự hết khi tạo tour mới; có lịch hẹn → "Đã hẹn".
- **Cột "Tour tiếp theo"** trên mọi dòng: tour sắp tới gần nhất của khách (ngày · Loại · DV) + nhãn **Dự kiến** (lộ trình tự sinh) hoặc **Đã lên lịch** (tour thật). Sau Laser / Plasma thấy ngay ngày Làm mới / Laser tiếp.
- **"Đã hỏi thăm"**: Popover ghi chú (không bắt buộc) → lưu 1 lượt hỏi thăm (ai, lúc nào, đã cover tới tour ngày nào); ghi chú vào hồ sơ khách nhãn **"CSKH"**. Khách ra khỏi danh sách tới khi làm tour mới.
- **Hoàn tác**: (a) nút "Hoàn tác" ngay trong thông báo thành công; (b) bộ lọc **"Đã hỏi thăm (7 ngày)"** liệt kê các lượt hỏi thăm gần đây kèm nút Hoàn tác. Hoàn tác = xoá lượt hỏi thăm + gỡ ghi chú CSKH đi kèm → khách quay lại "Cần hỏi thăm". Chỉ người ghi hoặc admin hoàn tác được.
- Lọc: Loại việc · Thời hạn (Cần làm / 7 ngày tới / Đã hẹn / Đã hỏi thăm / Tất cả) · Telesales (mặc định là mình). Gọi / chat SMAX (WhatsApp nếu không có hội thoại) + mở hồ sơ 360° như hiện tại.
- **Thông báo sáng** (chuông): thêm "N khách cần hỏi thăm", link `/care/cards`, gửi cho người có `care.view`.

## Capabilities

### New Capabilities
- `customer-care`: menu + quyền CSKH, danh sách CSKH thẻ liệu trình (cần hỏi thăm, đến hạn liệu trình, tour tiếp theo), lượt hỏi thăm + hoàn tác, thông báo sáng.

### Modified Capabilities
<!-- Không có spec chính cho thẻ / tour trong openspec/specs (chỉ có money-audit). journeyDue giữ nguyên. -->

## Non-goals

- Không lập bộ phận CSKH mới, không đổi người phụ trách (vẫn `customers.staff_id`).
- Không ghi kết quả chăm sóc có cấu trúc (hài lòng / phàn nàn…), không báo cáo CSKH — bảng lượt hỏi thăm đã đủ dữ liệu để làm sau.
- Không đổi khoảng cách 20 / 45 / 60 ngày của lộ trình, không đổi cách sinh tour dự kiến.

## Impact

- **Migration** `supabase/migrations/20261202100000_customer_care_cards.sql`: bảng `care_checkins` (+ RLS theo `care.*`), cấp `care.view/edit` cho Telesales, mở rộng RPC `journey_due_source` (thêm tour dự kiến, id / Master của tour, mốc đã hỏi thăm, lượt hỏi thăm 7 ngày), `notify_journey_digest` thêm số khách cần hỏi thăm + link mới + kiểm quyền `care.view`.
- Mới: `lib/care.ts` (+ test), `app/(app)/care/{page.tsx,cards/page.tsx,cards/actions.ts}`, `components/care/care-cards-table.tsx`.
- Sửa: `lib/permissions.ts`, `lib/notifications.ts` (+ test), `components/layout/{app-shell,notification-bell}.tsx`, `messages/{vi,en}.json`.
- Xoá / thay: `components/cards/journey-due.tsx` (→ bảng CSKH), `app/(app)/customers/journey/{page,actions}` (→ redirect).
- Không ảnh hưởng tiền thẻ, tour, báo cáo.
