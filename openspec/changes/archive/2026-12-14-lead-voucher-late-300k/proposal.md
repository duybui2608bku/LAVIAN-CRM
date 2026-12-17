# Proposal: lead-voucher-late-300k

## Why

- Chỉ Telesales Leader được tạo voucher → Telesales thường (vd Zila) không thấy nút, phải đổi ô Telesales sang Leader (dễ quên đổi lại, chuyển nhầm khách).
- Khách được phát voucher nhưng không tới đúng ngày → mã hết hạn, mất luôn ưu đãi. Sếp muốn khách vẫn còn ưu đãi **300.000 (tiền xe)**, dùng lúc nào cũng được.

## What Changes

- Mọi Telesales (`telesales`, `telesales_leader`, đang làm việc) được bấm **Generate voucher** ở lead-form.
- Mỗi khách giữ **1 mã duy nhất** (không sinh mã mới khi qua ngày):
  - Dùng **trong ngày phát** (`voucher_date` = hôm nay, UTC+7) → giảm **500.000**.
  - **Sau ngày phát** → tự động thành voucher **tiền xe 300.000**, không hết hạn.
  - Vẫn 1 lần / khách (1 thẻ chưa huỷ).
- Lead-form: khách đã có mã (bất kỳ ngày) → nút hiện mã; ảnh e-voucher vẽ theo số tiền hiện tại (500k "Today only" / 300k "Transport allowance · Valid any time").
- RPC `check_card_voucher`: hết lỗi `voucher_expired`; trả 500.000 hoặc 300.000 theo ngày phát.

## Capabilities

### Modified Capabilities
- `treatment-cards`: voucher lead-form — mọi Telesales tạo; quá ngày → 300.000 không hạn.

## Impact

- `supabase/migrations/20261205100000_voucher_late_300k.sql` (chạy tay)
- `app/lead-form/actions.ts`, `components/lead-form/{lead-form,voucher-card}.tsx`, `lib/voucher-image.ts`, `lib/cards.ts` (+test), `messages/{vi,en,id}.json`
