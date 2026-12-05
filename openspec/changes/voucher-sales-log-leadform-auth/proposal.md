# Proposal: voucher-sales-log-leadform-auth

## Why

- Sales muốn tặng voucher 500.000 ngay lúc bán thẻ để chốt khách — hiện chỉ Telesales tạo được (ở lead-form).
- Admin không biết voucher nào đã tạo / đã dùng / ai tạo. Mã đang lưu thẳng trên `customers` nên không có người tạo, không có lịch sử.
- Lead-form (nhúng SMAX) không đăng nhập: ai cũng chọn tên Telesales bất kỳ → không biết ai thật sự nhập / tạo voucher.
- Một thẻ chỉ được 1 voucher: có voucher đến trong ngày (500k) thì không cộng thêm voucher tiền xe 300k.

## What Changes

- Bảng mới `vouchers` (mã, khách, loại `telesales`/`sales`, ngày phát, người tạo, lúc tạo) thay cột `customers.voucher_code/voucher_date` (backfill mã cũ; cột cũ giữ lại, không ghi nữa).
- Giá trị giữ 1 công thức cho cả 2 loại: dùng trong ngày phát 500.000, sau đó 300.000 (tiền xe).
- **1 voucher / thẻ, 1 lần / khách:** thẻ chỉ có 1 cột voucher; `check_card_voucher` báo `voucher_used` nếu khách đã có thẻ chưa huỷ dùng voucher bất kỳ.
- Sales: nút **Tạo voucher 500.000** trong drawer bán thẻ (RPC `issue_sales_voucher`, cần `cards.edit`) → tự áp dụng. Khách đã có mã phát hôm nay → dùng lại mã đó.
- Admin: trang **Log voucher** `/vouchers` (chỉ admin): lọc khoảng ngày (tạo hoặc dùng trong khoảng), loại, trạng thái, tìm mã / khách; cột mã, khách, loại, người tạo, lúc tạo, giá trị, thẻ dùng, người bán thẻ, lúc dùng, trạng thái.
- Lead-form bắt buộc đăng nhập (email + mật khẩu, session lưu localStorage vì iframe SMAX khác site không gửi cookie). Server action nhận access token, xác thực → nhân viên = tài khoản đăng nhập; bỏ ô chọn Telesales. Chỉ Telesales / Telesales Leader / admin đang làm việc.
  - Tạo khách: `staff_id` = người đăng nhập. Cập nhật: giữ Telesales phụ trách cũ (trống thì gán người đăng nhập).

## Capabilities

### Modified Capabilities
- `treatment-cards`: voucher Sales, 1 voucher / thẻ, log voucher cho admin.
- `lead-form`: bắt buộc đăng nhập, Telesales = tài khoản.

## Impact

- `supabase/migrations/20261205140000_vouchers_table_sales_log.sql` (chạy tay)
- `app/lead-form/{page,actions}.ts(x)`, `components/lead-form/{lead-form,lead-login}.tsx`, `lib/supabase/lead-client.ts`
- `app/(app)/cards/actions.ts`, `components/cards/card-items-drawer.tsx`
- `app/(app)/vouchers/page.tsx`, `components/vouchers/vouchers-view.tsx`, `components/layout/app-shell.tsx`, `proxy.ts`
- `messages/{vi,en,id}.json`
