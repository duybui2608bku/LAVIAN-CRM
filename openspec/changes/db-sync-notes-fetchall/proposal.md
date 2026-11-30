## Why

Rà soát 30/11/2026 còn 3 điểm người dùng yêu cầu sửa:

- **DB lệch repo:**
  - Migration `20261123100000_drop_dead_finance_fields` chưa chạy, nên DB còn cột tiền / ghi chú cũ. Policy đọc `treatment_card_items` cũng thiếu quyền tour, nên Master không đọc được giá dòng thẻ (Hoá đơn / công tour ra trống). File cũ không chạy lại được, vì nó định nghĩa lại `tours_card_guard` bản cũ.
  - Unique SĐT (`20261119100000`) chưa chạy vì còn 1 cặp khách trùng.
- **Mất ghi chú khi sửa cùng lúc:** ghi chú khách / lịch hẹn / tour được đọc cả mảng, nối thêm, rồi ghi đè cả mảng. Hai người ghi cùng lúc thì mất 1 ghi chú. Lead-form cũng ghi đè mảng đọc lúc đầu.
- **Bảng bị cắt ở 1000 dòng:** PostgREST trả tối đa 1000 dòng mỗi lần. Các trang danh sách tải cả bảng một lần, nên quá mốc thì thiếu dữ liệu mà không báo.

## What Changes

- Migration mới `20261130110000_db_sync_notes_append.sql`:
  - Làm phần còn thiếu của file cũ, dựa trên định nghĩa hiện tại trên DB: policy đọc dòng thẻ, trigger log lịch hẹn, `tours_protect_confirmation`, `tours_audit`, drop cột.
  - Thêm RPC `append_notes` / `remove_note` (SECURITY INVOKER, chỉ các cột timeline đã biết).
- File cũ `20261123100000` ghi chú "KHÔNG CHẠY".
- Gộp cặp khách trùng SĐT duy nhất (cùng 1 người, IG + WA): giữ bản IG (có cọc), gắn hội thoại WhatsApp làm kênh thứ hai, xoá mềm bản WA. Sau đó chạy `20261119100000_customer_phone_unique.sql`.
- Code ghi chú chuyển sang RPC: `addAppointmentNote` / `deleteAppointmentNote`, `addCustomerNote`, `addQuickNote`, `addTourNote` / `deleteTourNote`, lead-form.
- `fetchAllResult` (`lib/supabase/fetch-all.ts`) cho các trang tải cả bảng: Quản lý bán hàng, Quản lý đặt lịch, Khách hàng, Khách tiềm năng, Thẻ (+ Sales Management), Tour (danh sách khách).

## Impact

- `supabase/migrations/20261130110000_db_sync_notes_append.sql` (mới), `supabase/migrations/20261123100000_drop_dead_finance_fields.sql` (chỉ ghi chú)
- `lib/notes.ts`, `lib/supabase/fetch-all.ts`
- `app/(app)/{appointments,customers,tour}/actions.ts`, `app/(app)/customers/customer-360-actions.ts`, `app/lead-form/actions.ts`
- `app/(app)/{appointments,customers/bookings,customers/potential,tour}/page.tsx`, `app/(app)/customers/customers-view.tsx`, `app/(app)/cards/data.ts`
