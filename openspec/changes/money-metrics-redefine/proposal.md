## Why

Ô "Doanh thu" đang là giá trị thẻ (gồm cả nợ), ô "Thực thu" ở Quản lý bán hàng lại là tiền đã thu của các thẻ đang lọc chứ không phải tiền vào trong kỳ. Cọc của khách chưa mua thẻ không nằm ở đâu cả. Chủ dự án chốt lại 02/01/2027.

## What Changes

- **Doanh số** = toàn bộ bill của thẻ (số trước đây tên Doanh thu).
- **Doanh thu** = tiền đã thu của chính các thẻ đó. Doanh số − Doanh thu = Công nợ.
- **Thực thu** = mọi tiền nhận trong kỳ theo ngày nhận: cọc, tiền thu ở thẻ, trả nợ thẻ cũ, trừ tiền hoàn theo ngày hoàn. Cọc tính một lần vào ngày nhận, không tính lại khi trừ vào thẻ.
- Áp dụng cho Quản lý bán hàng, Báo cáo, Báo cáo Sales, trợ lý CRM.
- Bảng mới `customer_deposits`: mỗi lần tiền cọc của khách đổi là một dòng, có ngày. Cọc cũ có ngày ước tính.
- Quản lý bán hàng: 12 ô theo demo. Upsales vào ô Doanh số, Chưa đến vào ô Khách đến, thêm ô Khách cọc.

**Không đổi:** hoa hồng Sales (0,5% tiền thu ở thẻ, cọc tính ngày bán thẻ), hoa hồng giới thiệu, KPI doanh số đã đặt (khoá `revenue` vẫn là giá trị thẻ), %Ads, AOV.

## Impact

- Migration `20270102150000_customer_deposits.sql`, chạy TRƯỚC khi đưa app lên. App lên trước thì các trang vẫn chạy, Thực thu tạm tính cọc vào ngày bán thẻ; riêng trợ lý hỏi Thực thu sẽ báo lỗi.
- `lib/{cash,deposits,cards,kpi,appointments,reports,sales-report,assistant-data,assistant-knowledge}.ts`, trang Quản lý bán hàng, Báo cáo, Báo cáo Sales, `messages/*.json`.
