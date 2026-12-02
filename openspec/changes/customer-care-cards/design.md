## Context

- "Đến hạn liệu trình" ở `/customers/journey` (`app/(app)/customers/journey/page.tsx` + `components/cards/journey-due.tsx`), quyền `customers.view`. Telesales không đọc được thẻ / tour (RLS) → dữ liệu qua RPC `journey_due_source` (security definer, không trả tiền), `journeyDue` (`lib/cards.ts`) tính ở server.
- Thông báo sáng: `ensureJourneyDigest` (`app/(app)/customers/journey/actions.ts`) → `journeyDigestCounts` (`lib/notifications.ts`) → RPC `notify_journey_digest(p_date, p_today, p_overdue)` (chỉ bộ phận Telesales, link `/customers/journey`, unique 1 / user / ngày).
- Tour: `tours.planned` = tour dự kiến do lộ trình tự sinh (`lib/roadmap-sync.ts`); tour thật có `technician_id` khi Master nhận. Loại tour = `service_detail` + `service_session` (`kindText`).
- Ghi chú khách: `customers.notes` (jsonb timeline) qua RPC `append_notes` / `remove_note` (SECURITY INVOKER) — `lib/notes.ts` (`newNote`, `appendNotes`, `removeNote`).
- Menu: `components/layout/app-shell.tsx` (`ITEMS`); quyền `lib/permissions.ts` (`PERMISSION_MODULES`, `MODULE_PATHS` mặc định `/<module>`, proxy chặn theo `moduleOfPath`); nhãn module ở trang Phân quyền = `nav.<module>`.
- DB Lavian 2026-12-02: 11 tour (6 dự kiến, 1 đã làm có Master, 4 thật chưa có Master), tour sớm nhất 23/11, 5 thẻ hiệu lực → **không cần mốc cắt ngày** khi bật tính năng.

## Goals / Non-Goals

**Goals:** menu CSKH riêng; 1 danh sách "ai cần gọi" cho khách thẻ; thấy tour tiếp theo; hỏi thăm có lịch sử + hoàn tác.

**Non-Goals:** bộ phận CSKH mới, kết quả chăm sóc có cấu trúc, báo cáo CSKH, đổi lộ trình.

## Decisions

### 1. Route + menu
- Menu cha `care` ("Chăm sóc khách hàng", icon `HeartHandshake`) ngay sau "Khách hàng"; con `careCards` → `/care/cards` (icon `CreditCard`), `perm: "care.view"`. Cha không có trang riêng → href = con đầu tiên (pattern sẵn có của `visible()`).
- `app/(app)/care/page.tsx` = `redirect("/care/cards")` (`homePath` có thể trả `/care`).
- `app/(app)/customers/journey/page.tsx` = `redirect("/care/cards")`; xoá `journey` khỏi menu Khách hàng, xoá `actions.ts` cũ.

### 2. Quyền `care.view` / `care.edit`
- `PERMISSION_MODULES.care = ["view", "edit"]` → `/care/**` tự thuộc module `care`. `care.edit` = ghi / hoàn tác lượt hỏi thăm.
- Migration **nối** key vào `telesales`, `telesales_leader`: `array(select distinct unnest(permissions || array['care.view','care.edit']))` — chạy lại an toàn, giữ quyền admin đã tick.
- Mở hồ sơ 360° cần `customers.view`, ghi chú CSKH vào hồ sơ cần `customers.edit` (Telesales có cả 2). Sau này bộ phận CSKH riêng thì admin tick thêm 2 quyền này.

### 3. "Cần hỏi thăm" — theo khách, không mốc ngày
- **Tour đã làm** = `!planned && technician_id != null && tour_date ≤ hôm nay` (chưa xoá, thuộc thẻ chưa huỷ / chưa hoàn). Tour quá ngày mà chưa có Master = chưa chắc đã làm → không tính (Master nhận là xuất hiện).
- **Mốc đã hỏi thăm** của khách = `max(covered_until)` các lượt hỏi thăm loại `card`.
- Khách **cần hỏi thăm** khi có tour đã làm với `tour_date > mốc` (chưa từng hỏi → mọi tour đã làm). 1 dòng / khách: tour đã làm gần nhất (ngày · Loại · DV · Master), số tour chưa hỏi thăm, "chờ N ngày" = hôm nay − ngày tour gần nhất.
- *Phương án bỏ:* dấu theo từng tour (`tour_id, day`) — sếp chỉ cần "ai cần hỏi thăm"; 1 khách làm 2 DV cùng ngày sẽ thành 2 việc. Mốc 1 / 7 ngày — sếp bỏ.

### 4. Bảng `care_checkins` (lượt hỏi thăm)
```
id uuid pk default gen_random_uuid()
customer_id uuid not null → customers on delete cascade
kind text not null default 'card' check (kind in ('card'))   -- mở rộng khi có CSKH nhóm khác
covered_until date not null       -- ngày tour đã làm gần nhất lúc bấm
note_id text                      -- id ghi chú CSKH trong customers.notes (để hoàn tác gỡ cùng)
created_by uuid not null default auth.uid() → profiles
created_at timestamptz not null default now()
index (customer_id, kind, covered_until desc), index (created_at desc)
```
- RLS: select `has_permission('care.view')`; insert `has_permission('care.edit') and created_by = auth.uid()`; delete `has_permission('care.edit') and (created_by = auth.uid() or is_admin())`. Không update. Grant select/insert/delete cho `authenticated`, revoke `anon`.
- Lưu `covered_until` (không lưu tour_id): tour mới làm sau lượt hỏi thăm tự đưa khách quay lại; sửa / xoá tour cũ không làm lượt hỏi thăm sai.
- Bảng này là **lịch sử CSKH** — dùng tiếp cho báo cáo / kết quả chăm sóc sau này.

### 5. Server actions (`app/(app)/care/cards/actions.ts`)
- `checkinCare({ customerId, coveredUntil, note? })`: `requirePermission("care.edit")`; zod (`uuid`, `iso.date` ≤ hôm nay UTC+7, note ≤ 2000); có note → `appendNotes(customers.notes, newNote({ title: "CSKH", text }))` trước, rồi insert lượt hỏi thăm kèm `note_id`; nếu insert lỗi → gỡ note vừa thêm. Trả `{ id }` cho nút Hoàn tác. `revalidatePath("/care/cards")`.
- `undoCareCheckin(id)`: `requirePermission("care.edit")`; đọc lượt (RLS) → `delete` (RLS chặn người khác, trả 0 dòng → báo lỗi) → có `note_id` thì `removeNote` (người ghi / admin, trùng điều kiện xoá lượt). `revalidatePath`.
- `ensureCareDigest()` (thay `ensureJourneyDigest`): chạy khi user có `care.view`.

### 6. RPC `journey_due_source` (giữ tên, `create or replace`)
- `tours`: bỏ lọc `not planned`; thêm `id`, `technician_id`, `planned` (journeyDue tự bỏ tour dự kiến).
- `customers`: thêm `cared_until` = mốc đã hỏi thăm.
- Thêm `checkins`: lượt hỏi thăm 7 ngày gần nhất `{ id, customer_id, covered_until, created_by, created_at, note }` (note = text ghi chú tra theo `note_id`).
- Guard: `has_permission('customers.view', 'cards.view', 'care.view')`. Vẫn không trả tiền.

### 7. Logic thuần `lib/care.ts` (+ test, dùng chung page + digest)
- `doneTour(t, today)`, `careWaiting(cards, tours, caredUntil, today)` → `{ customer_id, last, count }[]`.
- `nextTour(cards, tours, today)` → tour sắp tới gần nhất / khách: tour chưa xoá của thẻ hiệu lực, chưa "đã làm", và (dự kiến hoặc `tour_date ≥ hôm nay`); sắp theo ngày (cùng ngày: xoá cũ trước). Trả `{ tour, planned }`.
- `careTasks(src, today)` = gộp `journeyDue` + `careWaiting` → dòng cho bảng. `careDigestCounts(src, me, today)` = `{ today, overdue, care }` (khách của mình, liệu trình chưa hẹn; cần hỏi thăm). `journeyDigestCounts` bỏ, chuyển vào đây.

### 8. Trang `/care/cards`
- Server page: 1 lần RPC + `services` + `profiles` → `careTasks` → `CareRow[]` + `CheckinRow[]`.
- `components/care/care-cards-table.tsx` (thay `journey-due.tsx`):
  - Cột: **Mốc** (liệu trình: hạn + Quá hạn / Hôm nay / Còn n ngày; hỏi thăm: ngày tour + "Chờ n ngày") · **Khách** (mở 360°) · **Việc** (Kiểm tra Laser / Dặm n / **Hỏi thăm sau tour** + DV · Master · "+k tour") · **Tour tiếp theo** (ngày · Loại · DV + tag Dự kiến / Đã lên lịch; không có → "Chưa có") · **Telesales** · **Liên hệ** (gọi / chat) · **Thao tác** (nút "Đã hỏi thăm" khi có `care.edit`).
  - Lọc: **Loại việc** (Tất cả / Cần hỏi thăm / Liệu trình); **Thời hạn**: Cần làm (liệu trình hạn ≤ hôm nay chưa hẹn + mọi khách cần hỏi thăm) / 7 ngày tới / Đã hẹn (liệu trình có lịch hẹn) / **Đã hỏi thăm** (7 ngày, bảng lượt: thời điểm · khách · người hỏi · ghi chú · Hoàn tác) / Tất cả; **Telesales** (mặc định mình nếu là Telesales).
  - Sắp xếp: hạn / ngày tour cũ nhất lên đầu (khách chờ lâu nhất trước).
  - "Đã hỏi thăm": Popover (ô ghi chú 3 dòng, không bắt buộc, Huỷ / Xác nhận, loading); thành công → toast có nút **Hoàn tác** (gọi `undoCareCheckin`).
  - Theo ui-ux-pro-max: nút icon có `aria-label` / `title`, vùng bấm ≥ 32px, tag màu ngữ nghĩa có chữ (không chỉ màu), tôn trọng dark mode, mobile cuộn ngang bảng như hiện tại.

### 9. Thông báo sáng
- RPC mới `notify_journey_digest(p_date, p_today, p_overdue, p_care int default 0)` (drop bản 3 tham số): kiểm `has_permission('care.view')` thay bộ phận; `data.care`; link `/care/cards`. App cũ gọi 3 tham số vẫn chạy (default) → thứ tự deploy / chạy migration không gây lỗi.
- `notificationParts`: thêm phần `careWaiting` ("{n} khách cần hỏi thăm"); key `journeyToday/Overdue` giữ.

## Risks / Trade-offs

- **Master nhận tour trễ** → khách vào "Cần hỏi thăm" trễ. Chấp nhận: chưa có Master thì chưa chắc tour đã làm.
- **Hoàn tác của người khác**: chỉ người ghi / admin → leader muốn sửa phải nhờ admin. Đơn giản, đúng trách nhiệm.
- **Note đã thêm nhưng insert lượt lỗi** → action gỡ note (best effort); trường hợp hiếm còn sót note thì người dùng tự xoá ở 360°.
- RPC trả thêm tour dự kiến + lượt 7 ngày — nhỏ, 1 round trip.

## Migration Plan

1. Chạy `20261202100000_customer_care_cards.sql` ở Supabase SQL Editor (sau `20261128100000_realtime_notifications.sql`, `20261123160000_card_code_refund_delete.sql`).
2. Deploy app. Link cũ `/customers/journey` tự chuyển.
3. Rollback: deploy bản cũ (RPC mới vẫn tương thích: thêm field, default tham số); bảng `care_checkins` + key `care.*` để lại vô hại.
