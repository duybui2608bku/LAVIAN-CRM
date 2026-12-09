# Proposal: sales-voucher-monthly-quota

## Why

Sales đang tạo voucher 500.000 không giới hạn khi bán thẻ → nguy cơ lạm phát voucher (giảm giá tràn lan).

## What Changes

- Mỗi người tạo tối đa **30 voucher loại `sales` / tháng** (tháng theo giờ Việt Nam, tính theo `vouchers.created_by` + `issued_on`).
- Chặn ngay trong RPC `issue_sales_voucher`: vượt hạn mức → lỗi `voucher_quota`, drawer báo "Bạn đã tạo đủ 30 voucher tháng này".
- Khách đã có mã phát hôm nay → trả lại mã cũ, **không** tính thêm lượt.
- Khoá theo người tạo (advisory lock) để 2 lần bấm song song không vượt 30.
- Không đụng voucher Telesales (lead-form) và việc nhập mã có sẵn.

## Capabilities

### Modified Capabilities
- `treatment-cards`: hạn mức voucher Sales theo tháng.

## Impact

- `supabase/migrations/20261209100000_sales_voucher_monthly_quota.sql` (chạy tay)
- `app/(app)/cards/actions.ts` (map lỗi), `messages/{vi,en,id}.json`
