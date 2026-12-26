## Why

Tỉ lệ chốt tháng 12 ở Báo cáo Sales là 94,2%, cao hơn thật: khách có hẹn mà không thành thẻ, lịch còn để "Chưa đến", không nằm trong phép chia nào. Không mua chỉ có 2 vì trạng thái đó mới có từ 25/12.

## What Changes

- **Không mua** = lịch Đã đến không mua, cộng khách có hẹn trong kỳ mà tới nay chưa có thẻ, kể cả lịch còn Chưa đến.
- Trừ: khách có tiền cọc, lịch hôm nay và hôm qua, lịch đã huỷ / đổi, khách đã mua thẻ (kể cả thẻ ở dữ liệu sheet cũ). Mỗi khách tính một lần, ở lịch gần nhất.
- **Tỉ lệ chốt** = Số thẻ / (Khách đến + khách không mua mà lịch còn Chưa đến).
- Bảng Lý do không mua có dòng "Chưa ghi lý do". Áp dụng cả bảng Theo từng Sales ở trang Báo cáo.

**Không làm:** sửa trạng thái lịch trong DB; đổi ô Khách đến, Khách mua của trang Báo cáo.

## Impact

- `lib/{sales-report,kpi,assistant-data,assistant-knowledge}.ts`, `app/(app)/cards/report/actions.ts`, `components/reports/sales-report-view.tsx`, `messages/*.json`
- Không có migration.
