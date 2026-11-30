## Why

- Hoàn thẻ hiện chạy ngay khi người có quyền `cards.edit` bấm (Sales tự hoàn được, không ai duyệt). Hoàn thẻ khoá thẻ, xoá tour, trừ tiền — không hoàn tác — nên cần admin duyệt.
- Nút **Huỷ thẻ** luôn hiện với admin, bấm xác nhận xong mới báo lỗi "đã thu tiền" / "đã có tour Master nhận".

## What Changes

- **Yêu cầu hoàn:** người có `cards.edit` (không phải admin) bấm Hoàn thẻ → lưu **yêu cầu hoàn** (số tiền, cách hoàn, lý do, người yêu cầu) trên thẻ, thẻ ở trạng thái **Chờ duyệt hoàn**; thẻ chưa khoá. Admin nhận thông báo.
- **Duyệt:** admin mở thẻ → form hoàn điền sẵn theo yêu cầu (sửa được) → **Duyệt hoàn** = hoàn thẻ như cũ (RPC `refund_treatment_card`, nay chỉ admin). Admin tự hoàn vẫn chạy ngay.
- **Từ chối:** admin bấm Từ chối → xoá yêu cầu, người yêu cầu nhận thông báo.
- Đang chờ duyệt: không gửi thêm yêu cầu (UI ẩn nút, DB raise `refund_pending`).
- Trang Thẻ: trạng thái + bộ lọc **Chờ duyệt hoàn**; nhật ký thẻ ghi "Yêu cầu hoàn" / "Từ chối hoàn".
- **Huỷ thẻ:** chỉ hiện khi huỷ được — admin + `cards.delete`, thẻ còn hiệu lực, Σ thanh toán = 0, không tour nào có Master nhận. Server vẫn kiểm như cũ.

## Impact

- `supabase/migrations/20261130130000_card_refund_approval.sql` (cột yêu cầu hoàn, RPC `request_card_refund`, `refund_treatment_card` chỉ admin, admin từ chối = update cột, thông báo)
- `app/(app)/cards/actions.ts`, `types/card.ts`, `lib/cards.ts`, `lib/notifications.ts`
- `components/cards/card-drawer.tsx`, `components/cards/cards-view.tsx`
- `messages/{vi,en}.json`
