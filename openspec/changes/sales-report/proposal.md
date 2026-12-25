## Why

Chưa có báo cáo cho team Sales. Trang Báo cáo chỉ có bảng hoa hồng, và tính tiền cho người **tạo thẻ**: đo trên DB 17/12/2026 (chỉ dữ liệu CRM), 33/120 thẻ tháng 12 có người tạo khác Sales trên lịch, 31 thẻ trong đó do quản trị viên tạo hộ. Doanh số và hoa hồng của các thẻ này không về Sales đã bán.

Công nợ cũng không ai theo dõi theo người: 28 thẻ còn nợ 93,3 triệu Rp, 73,2 triệu đã quá 7 ngày.

## What Changes

- **BREAKING** (đổi quyết định 22/11/2026, chủ dự án chốt 17/12/2026): tiền của thẻ tính cho **Sales trên lịch bán thẻ**; thẻ không có lịch hoặc lịch không có Sales → người tạo thẻ. Áp dụng cho doanh số, công nợ, hoa hồng 0,5% ở mọi trang.
- Trang mới **Báo cáo Sales** (`/cards/report`), lọc theo khoảng ngày, so với kỳ trước:
  - Thẻ số: Giá trị thẻ bán, Đã thu, Số thẻ (kèm trung bình), Tỉ lệ chốt, Bán thêm, Công nợ hiện tại.
  - Bảng từng Sales: khách đến, thẻ bán, tỉ lệ chốt, giá trị, bán thêm, voucher, đã thu, hoa hồng, công nợ.
  - Dòng cảnh báo số lịch đã qua ngày còn "Chưa đến", vì tỉ lệ chốt sai khi lịch chưa cập nhật.
- Người xem: quản trị viên và Sales Leader xem cả team; Sales chỉ xem số của mình; người khác không vào được.

**Không làm:** danh sách khách / thẻ (trang chỉ hiện số liệu tổng hợp, chủ dự án chốt 17/12/2026), mục tiêu tháng, lý do khách không mua (chưa có chỗ nhập), trạng thái "Không đến" (`close-overdue-visits`), khoá kỳ hoa hồng (`commission-period-lock`), xuất Excel.

## Capabilities

### New Capabilities
- `sales-report`: số liệu bán hàng theo từng Sales và cách gán thẻ cho Sales.

### Modified Capabilities

## Impact

- Không có migration; RLS hiện có đủ (`cards.view` đọc được thẻ, dịch vụ, khoản thu, lịch).
- Mới: `lib/sales-report.ts` (+ test), `app/(app)/cards/report/{page.tsx,actions.ts}`, `components/reports/sales-report-view.tsx`.
- Sửa: `app/(app)/reports/actions.ts`, `components/layout/app-shell.tsx`, `app/(app)/layout.tsx`, `messages/*.json`.
