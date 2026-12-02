## 1. Database (supabase)

- [x] 1.1 Migration `supabase/migrations/20261202100000_customer_care_cards.sql` (idempotent, comment mục đích + thứ tự chạy): bảng `care_checkins` + index + RLS + grant; nối `care.view/edit` cho Telesales; `journey_due_source` mở rộng; `notify_journey_digest` 4 tham số; khối Kiểm tra
- [x] 1.2 Chạy thử trong transaction trên DB Lavian rồi rollback (quyền idempotent, RLS chặn giả danh + xoá hộ, hoàn tác, digest 4 tham số) — **ĐÃ CHẠY trên Lavian 2026-12-02** (MCP apply_migration)

## 2. Logic (lib + test)

- [x] 2.1 `lib/permissions.ts`: module `care: ["view", "edit"]` (+ test nếu cần)
- [x] 2.2 `lib/care.ts`: `careWaiting`, `nextTour`, `careTasks`, `careDigestCounts` + `lib/care.test.ts` theo các kịch bản spec
- [x] 2.3 `lib/notifications.ts`: bỏ `journeyDigestCounts`, thêm phần `careWaiting` vào `journey_digest` + test

## 3. Server

- [x] 3.1 `app/(app)/care/page.tsx` (redirect), `app/(app)/care/cards/page.tsx` (`care.view`)
- [x] 3.2 `app/(app)/care/cards/actions.ts`: `checkinCare`, `undoCareCheckin`, `ensureCareDigest`
- [x] 3.3 `app/(app)/customers/journey/page.tsx` → redirect; xoá `actions.ts` cũ; `notification-bell.tsx` gọi `ensureCareDigest`

## 4. UI (ui-ux-pro-max)

- [x] 4.1 `app-shell.tsx`: menu `care` → `careCards`; bỏ `journey`
- [x] 4.2 `components/care/care-cards-table.tsx` (thay `components/cards/journey-due.tsx`): cột Mốc / Khách / Việc / Tour tiếp theo / Telesales / Liên hệ / Thao tác; lọc Loại việc + Thời hạn (có Đã hỏi thăm) + Telesales; Popover "Đã hỏi thăm"; toast Hoàn tác; bảng lượt hỏi thăm có Hoàn tác
- [x] 4.3 i18n vi/en: `nav.care`, `nav.careCards`, `care.*`, `notify.careWaiting`; bỏ `nav.journey`, `journey.*` không còn dùng

## 5. Rà soát & kiểm tra

- [x] 5.1 ponytail: rà tối giản
- [x] 5.2 tsc + eslint + node --test
- [ ] 5.3 Xem trên trình duyệt (hỏi trước khi bật dev server — máy ít RAM)
- [x] 5.4 memory-bank
