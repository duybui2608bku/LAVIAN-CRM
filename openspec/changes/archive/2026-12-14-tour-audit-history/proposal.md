## Why

Thẻ liệu trình đã có "Lịch sử thao tác" (nhật ký `card_audit` do trigger ghi). Tour cũng được ghi vào nhật ký này, nhưng chỉ xem được trong drawer thẻ — tour ngoài thẻ không có chỗ xem, người chỉ có quyền Tour cũng không đọc được. Nhật ký tour còn bỏ sót: đổi ảnh, chốt lịch tour dự kiến, đổi khách / dịch vụ (tour ngoài thẻ).

## What Changes

- Migration `20261130120000_tour_audit_history.sql`:
  - Trigger `tours_audit` theo dõi thêm `planned`, `before_images`, `after_images`, `extra_images`.
  - Policy `card_audit_read`: người có quyền tour (`tour.view/edit/delete`) đọc nhật ký của bảng `tours`.
- Server action `getTourHistory(tourId)` (quyền `tour.view`).
- `auditEntries` thêm dòng: chốt lịch, đổi ảnh, đổi khách, đổi dịch vụ.
- Tách component lịch sử ra `components/cards/audit-history.tsx`, dùng chung cho drawer thẻ và drawer tour (mục "Lịch sử thao tác" ở cuối drawer tour, bấm Xem mới tải).

## Impact

- `supabase/migrations/20261130120000_tour_audit_history.sql` (mới)
- `app/(app)/tour/actions.ts`, `lib/cards.ts`
- `components/cards/{audit-history,card-drawer}.tsx`, `components/tour/tour-drawer.tsx`
- `messages/{vi,en}.json`
