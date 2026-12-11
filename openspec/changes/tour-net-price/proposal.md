## Why

Thẻ ALIS0074: Shading 1.500.000 − voucher 500.000 → khách trả 1.000.000, nhưng Master thấy Hoá đơn tour 1.500.000 và công Master tính trên 1.500.000. Voucher lưu ở cấp thẻ (`treatment_cards.voucher_amount`), tour chỉ đọc giá dòng thẻ (`treatment_card_items.price`).

## What Changes

- Computed field `public.net_price(treatment_card_items)` = giá dòng − phần voucher chia theo tỷ lệ giá các dòng bán lúc tạo thẻ (DV upsale bán sau giữ nguyên giá).
- Trang Tour / phiếu / Excel (`TOUR_FIELDS`) và Lịch sử tour (`/upsells`) đọc `net_price` thay `price` → Hoá đơn + công Master đã trừ voucher.
- Thẻ trong drawer tour: Master (không có quyền tiền thẻ) thấy Tổng DV − Voucher = Giá trị khi thẻ có voucher.

## Impact

- DB: migration `20261211150000_item_net_price.sql` — chạy TRƯỚC khi deploy code.
- Code: `types/tour.ts`, `app/(app)/upsells/page.tsx`, `components/cards/card-drawer.tsx`, `lib/tours.ts` (comment).
- Công Master các tháng trước của thẻ có voucher cũng giảm theo (số hiển thị tính lại mỗi lần xem, không lưu).
