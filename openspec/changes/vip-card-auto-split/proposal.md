## Why

Gói VIP bán mày và môi chung một giá. Sales ghi hết tiền vào dòng VIP, dòng môi để 0, nên Master làm môi không có công. 4 thẻ được chia đôi bằng tay, 6 thẻ thì không (21/12/2026: ALIS0051, 0053, 0137, 0157, 0170, 0172). Phụ thuộc người nhập nhớ chia thì sẽ còn sót.

## What Changes

- Thẻ có dịch vụ VIP mày và một dịch vụ môi, **một trong hai dòng giá 0** → tiền sau voucher của cặp tự chia đôi khi tính Hoá đơn tour và công Master.
- Cả hai dòng đều có giá → giữ đúng số người dùng ghi, không chia lại.
- Áp dụng cho cả thẻ đã bán, không sửa giá đã ghi trên thẻ.
- Voucher của thẻ mà mọi dòng gốc đều 0 (dòng có giá được thêm sau) được chia theo các dòng có giá, trước đây bị bỏ qua nên công tính trên giá chưa giảm.

Không làm: đổi giá hiển thị ở thẻ / hoá đơn khách, đổi tỷ lệ 7% / 3%, thẻ không phải VIP, thẻ nhập từ sheet, chốt kỳ lương (`commission-period-lock`).

## Capabilities

### New Capabilities

### Modified Capabilities
- `tour-roadmap-commission`: công Master của thẻ VIP mày + môi.

## Impact

- Migration `20261221100000_vip_net_price_split.sql`: thay hàm `net_price`. Không đổi mã app, không cần deploy.
