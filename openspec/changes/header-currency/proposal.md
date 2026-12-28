## Why

Tỷ giá IDR / VND đang ghi cứng 1,6 trong khi thực tế khoảng 1,41, nên số VND cao hơn thật khoảng 13%. Loại tiền lại gắn với ngôn ngữ, người dùng không tự chọn được và không biết đang quy đổi theo tỷ giá nào.

## What Changes

- Header có ô chọn VND / IDR kèm tỷ giá đang dùng, cho mọi tài khoản. Mặc định Rupiah ở mọi ngôn ngữ, nhớ lựa chọn bằng cookie.
- Tỷ giá lấy từ Frankfurter, lỗi thì fawazahmed0 (đều miễn phí, không cần khoá), server lưu tạm 6 giờ. Cả hai lỗi thì giữ tỷ giá lấy được gần nhất; chưa từng lấy được thì dùng số dự phòng trong code.
- Mọi số tiền chỉ xem theo ô chọn, gồm trang Marketing và công, giá tour của Master (trước đây luôn VND). Trợ lý CRM trả số theo cùng lựa chọn.

**Không làm:** nhập tiền bằng VND; lưu tỷ giá từng ngày (số VND của kỳ cũ đổi theo tỷ giá hôm nay); đổi thẻ in, phiếu tour, Excel, ảnh voucher; đổi thẻ quảng cáo trong Trợ lý CRM (tiền gốc của tài khoản quảng cáo).

## Impact

- `lib/{currency,exchange-rate,reports,assistant-data,assistant-server,assistant-knowledge}.ts`, `hooks/use-money.ts`, `components/common/currency.tsx`, `components/layout/{app-shell,currency-select}.tsx`, các màn hình có tiền, `messages/*.json`
- Không có migration.
