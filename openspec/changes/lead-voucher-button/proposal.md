# Proposal: lead-voucher-button

## Why

Sếp muốn Telesales **chủ động bấm nút** tạo voucher ở lead-form (không tự sinh khi tạo khách), và voucher là **thẻ e-voucher dạng ảnh** đẹp (tông tím/vàng logo, mã vạch) để copy dán thẳng vào tin nhắn SMAX gửi khách.

## What Changes

- Lead-form: bỏ tự sinh mã khi Submit tạo khách. Thêm nút **Generate voucher** (khách đã có trong CRM + màn hình thành công sau khi tạo). Đã có mã còn hạn hôm nay → nút đổi thành **Voucher LVxxxxxx** mở lại thẻ.
- Server action `generateLeadVoucher(smaxId, phone)`: tìm khách như `checkLeadCustomer`; còn mã hôm nay → trả mã cũ; khách đã dùng voucher cho thẻ chưa huỷ → báo lỗi; còn lại ghi `voucher_code` + `voucher_date = hôm nay` (update có điều kiện, bấm 2 lần không ra 2 mã).
- Modal thẻ e-voucher: vẽ bằng canvas (logo, `Rp 500.000`, hạn dùng hôm nay, "Single use", mã vạch Code 128-B, mã chữ) → hiện dạng `<img>` (chuột phải "Copy image" được). Nút **Copy image** (Clipboard API, khung SMAX chặn → tự tải PNG) + **Copy code**.
- `lib/barcode.ts`: mã hoá Code 128-B (thuần, có test).
- Không đổi DB: dùng lại `customers.voucher_code/voucher_date`, `check_card_voucher`.

## Capabilities

### Modified Capabilities
- `treatment-cards`: voucher lead-form sinh bằng nút, hiển thị dạng e-voucher ảnh.

## Impact

- `app/lead-form/actions.ts`, `components/lead-form/{lead-form,voucher-card}.tsx`, `lib/barcode.ts` (+test), `lib/voucher-image.ts`, `messages/{vi,en}.json`
