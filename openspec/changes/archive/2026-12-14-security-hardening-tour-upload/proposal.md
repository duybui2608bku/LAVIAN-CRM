## Why

Rà soát 30/11/2026 (đối chiếu `docs/analysis/2026-11-27-phan-tich-da-vai-tro.md`) còn 4 lỗ hổng quyền mà người dùng yêu cầu sửa:

- **RLS tour quá rộng (S4):** `tours_update` chỉ cần `tour.edit`. Master gọi REST thẳng là đổi được `technician_id` sang mình (cướp tour người khác), sửa / xoá tour không phải của mình. Server action đã chặn, DB chưa.
- **`/api/upload` công khai (S5):** không cần đăng nhập, tin `file.type` do client khai (lọt SVG / file bất kỳ đổi đuôi).
- **Cột hoàn tiền ghi thẳng được:** `treatment_card_items` còn grant `update (refunded_at, refund_amount, refund_note)` cho `authenticated` — app không còn ghi các cột này (hoàn cả thẻ đi qua RPC security definer).
- **`requireAdmin` không kiểm `status`:** admin bị khoá vẫn gọi được server action admin (nếu còn phiên).

## What Changes

- **Trigger DB `tours_staff_guard`** (BEFORE INSERT/UPDATE, chỉ áp cho non-admin đã đăng nhập):
  - Insert: không kèm Master (`technician_id` phải null).
  - Đổi `technician_id`: chỉ **nhận** (null → chính mình, bộ phận `technician`, không đổi cột nào khác) hoặc **trả** (chính mình → null).
  - Master (bộ phận `technician`) chỉ sửa tour của chính mình (ngoài thao tác nhận).
  - Không xoá mềm tour đã có Master.
- **Revoke** `update (refunded_at, refund_amount, refund_note)` trên `treatment_card_items`; chỉ còn `sessions`.
- **`/api/upload`:** bắt buộc user đăng nhập + `active`, HOẶC token ký HMAC (hạn 24h) do trang `/lead-form` cấp khi render. Kiểm magic bytes (JPEG / PNG / GIF / WEBP / HEIC / AVIF), còn lại (kể cả SVG) từ chối.
- **`requireAdmin`** và hàm DB **`is_admin()`:** thêm điều kiện `status = 'active'`.
- **Giữ nguyên:** quyền hoàn thẻ / thu tiền âm theo `cards.edit` (người dùng chốt 30/11).

## Impact

- `supabase/migrations/20261130100000_tour_staff_guard_upload.sql` (mới)
- `app/api/upload/route.ts`, `lib/upload-token.ts` (mới, + test), `lib/image-type.ts` (mới, + test)
- `components/common/image-upload.tsx`, `components/lead-form/lead-form.tsx`, `app/lead-form/page.tsx`
- `lib/auth.ts`
