# Proposal: payment-add-photos

## Why

Khoản thu đã lưu không có chỗ thêm ảnh hoá đơn / chuyển khoản. DB thật 14/12/2026: 58/90 khoản thu nhập tay không có ảnh
(một phần do lỗi ở change `payment-wait-for-photos`). Muốn có ảnh, quản trị viên phải xoá khoản thu rồi thu lại, làm sai giờ thu.

## What Changes

- Mỗi khoản thu trong thẻ có nút "Thêm ảnh" (chọn nhiều ảnh), tải xong là lưu ngay.
- Ai có quyền sửa thẻ (`cards.edit`) đều thêm được, khi thẻ chưa huỷ, chưa hoàn, không phải thẻ sheet chưa dùng tiếp.
- Hàm DB `add_card_payment_images`: chỉ nối thêm ảnh. Không mở quyền UPDATE trên bảng khoản thu, nên số tiền, giờ thu, ảnh cũ không đổi được.
- Lịch sử thao tác ghi "Thêm ảnh thanh toán …: 0 → 2 ảnh".

## Không làm

- Không cho xoá / thay ảnh của khoản thu đã lưu (ảnh là chứng từ).
- Không sửa số tiền, cách thu, ghi chú. Không đánh dấu hay lọc khoản thu thiếu ảnh.

## Impact

- `supabase/migrations/20261214120000_card_payment_add_images.sql` (chạy TRƯỚC khi đưa code lên)
- `app/(app)/cards/actions.ts`, `lib/cards.ts`, `components/cards/card-drawer.tsx`, `components/tour/photo-field.tsx`, `messages/*.json`
- Spec nền: `treatment-cards` (thêm mục mới)
