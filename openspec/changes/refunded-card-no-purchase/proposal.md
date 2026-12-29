## Why

Khách đã trả tiền nhưng Master không làm được (ví dụ chân mày cũ còn quá đậm), cơ sở hoàn lại hết. Thẻ đã hoàn vẫn bị tính là có thẻ, nên lịch cứ hiện "Đã mua" và không chọn được "Đã đến không mua".

## What Changes (người dùng yêu cầu 2026-12-29)

- Thẻ đã hoàn hết số đã thu (gồm cọc) không còn tính là đã mua. Hoàn một phần vẫn là đã mua.
- Lịch có thẻ như vậy hiện lại **Đã đến**, và chọn được **Đã đến không mua** kèm lý do. Sales tự chọn, hệ thống không tự đổi.
- Áp dụng ở mọi chỗ hiện Đã mua, icon link đánh giá, và số Khách mua / Trung bình đơn ở dải số liệu Quản lý bán hàng.

**Không đổi:** quy trình hoàn tiền, doanh thu, số khách đến, trang báo cáo Sales, giai đoạn khách. Không có migration.

## Impact

`lib/{cards,sold-appointments,ratings-server,assistant-knowledge}.ts`, `app/(app)/appointments/*`, `app/(app)/customers/customer-360-actions.ts`, `components/appointments/*`, `messages/*.json`.
