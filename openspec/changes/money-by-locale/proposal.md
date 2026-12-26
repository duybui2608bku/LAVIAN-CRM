## Why

Chọn tiếng Việt nhưng chỉ trang Báo cáo hiện VND; các trang còn lại (Lịch hẹn, Thẻ, Khách hàng, Tour, Voucher, Báo cáo Sales / Master riêng...) vẫn hiện Rupiah.

## What Changes

- Mọi số tiền chỉ xem trong CRM theo ngôn ngữ: tiếng Việt → VND, tiếng Indonesia / Anh → Rupiah, dùng chung `useMoney`.
- Thông báo và Trợ lý CRM theo cùng luật.
- Ô nhập tiền có chữ "Rp" ở đầu và luôn nhận Rupiah. Giao diện tiếng Việt hiện thêm công nợ Rupiah cạnh ô thu tiền và ô chi hoa hồng.

**Không làm:** nhập tiền bằng VND; lấy tỷ giá theo ngày; đổi loại tiền trang Marketing (tiền gốc của tài khoản quảng cáo); đổi thẻ in, phiếu tour, Excel, ảnh voucher.

## Impact

- `hooks/use-money.ts`, `lib/{currency,notifications,assistant-data,assistant-knowledge}.ts`, `components/**`, `messages/*.json`
- Không có migration.
