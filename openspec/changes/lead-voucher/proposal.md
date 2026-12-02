# Proposal: lead-voucher

## Why

Telesales cần một mã voucher gửi khách ngay khi tạo khách ở lead-form, để kích khách tới cơ sở **ngay trong ngày**. Khách tới trong ngày và mua thẻ → nhập mã, thẻ được giảm 500.000 IDR.

## What Changes

- DB `customers`: `voucher_code text` (unique, dạng `LV` + 6 ký tự dễ đọc) + `voucher_date date` (ngày tạo, giờ VN/WIB). Chỉ lead-form **tạo khách mới** sinh mã.
- DB `treatment_cards`: `voucher_code text` + `voucher_amount bigint default 0`. Mỗi mã chỉ dùng cho 1 thẻ chưa huỷ (unique partial index).
- RPC mới `check_card_voucher(customer, code)`: mã phải đúng khách, `voucher_date` = hôm nay, chưa dùng → trả 500.000. Lỗi: `voucher_invalid` / `voucher_expired` / `voucher_used`.
- RPC `create_treatment_card` thêm `p_voucher` (gọi `check_card_voucher`): `voucher_amount = least(500.000, tổng DV)`, cọc trừ tối đa phần còn lại.
- Tiền thẻ: voucher là **giảm giá** → Giá trị thẻ = Σ giá DV − voucher (không phải tiền đã thu, không hoàn được). Trigger thu tiền `treatment_card_payments_guard` trừ voucher khi tính công nợ.
- Lead-form: tạo xong hiện mã voucher (copy được) trên màn hình thành công; mở lại khách cùng ngày vẫn thấy mã dưới nút Submit.
- Drawer bán thẻ: ô nhập voucher + nút Áp dụng (kiểm tra ngay), dòng "Voucher − 500.000" như dòng Tiền cọc. Drawer thẻ, bản in, Customer 360 hiện/tính voucher. Meta Purchase = tổng DV − voucher.

## Capabilities

### Modified Capabilities
- `treatment-cards`: voucher lead-form giảm giá thẻ.

## Impact

- `supabase/migrations/20261202150000_lead_voucher.sql`
- `app/lead-form/actions.ts`, `components/lead-form/lead-form.tsx`
- `lib/cards.ts`, `types/card.ts`, `types/customer-360.ts`, `app/(app)/cards/actions.ts`, `app/(app)/customers/customer-360-actions.ts`
- `components/cards/{card-items-drawer,card-drawer,card-print}.tsx`, `components/appointments/appointments-manager.tsx`
- `messages/{vi,en}.json`
