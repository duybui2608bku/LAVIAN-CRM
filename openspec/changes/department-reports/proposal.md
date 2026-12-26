## Why

Chủ dự án duyệt bản demo 3 báo cáo theo bộ phận (`docs/demo-bao-cao/`, 19/12/2026) và yêu cầu làm thật ngày 24/12/2026. Hiện trạng:

- **Telesales** (`/reports/telesales`): đã chạy, khớp demo.
- **Sales** (`/cards/report`): đã có mã khớp demo nhưng bị ẩn với mọi người từ 17/12 (`SALES_REPORT_HIDDEN`).
- **Master**: chưa có. Trang Tour và Lịch sử chỉ liệt kê từng tour, không so được các Master với nhau hay với kỳ trước.

Đo trên DB thật 01–24/12/2026: 178 tour đã có Master nhưng 0 tour được xác nhận; 74 tour đã qua ngày chưa Master nào nhận; Master chưa bán thêm dịch vụ nào. Báo cáo phải làm lộ các con số này, không che đi.

## What Changes

- Trang mới **Báo cáo Master** (`/tour/report`, menu dưới Báo cáo), lọc theo khoảng ngày, so với kỳ trước:
  - Thẻ số: Tour đã làm, Hoá đơn, Công tour, Khách đã làm, Bán thêm, Chưa xác nhận.
  - Biểu đồ tour theo ngày (tổng và Làm mới), tour theo loại; bảng từng Master.
  - Cảnh báo số tour đã qua ngày mà chưa Master nào nhận.
- **Mở lại Báo cáo Sales**, bỏ cờ `SALES_REPORT_HIDDEN`. Người xem giữ như `sales-report`: quản trị viên và Sales Leader xem cả team, Sales xem số của mình.
- 26/12: trang Báo cáo (`/reports`) bỏ cột Hoa hồng ở bảng Sales, cột Công tour và Chưa xác nhận ở bảng Master (chủ dự án yêu cầu). Trang Báo cáo Sales và Báo cáo Master giữ đủ cột.
- 26/12: trang Báo cáo (`/reports`) thêm hạng cạnh tên ở bảng Sales (theo giá trị thẻ) và bảng Master (theo số tour), cùng kiểu với bảng Telesales.
- 26/12 (sau đó): trả lại cột Hoa hồng 0,5% ở bảng Sales của trang Báo cáo (chủ dự án yêu cầu).
- 26/12: bảng Theo từng Sales bỏ dòng "Chưa gán" ở cả `/reports` và `/cards/report`; dòng Tổng vẫn gồm phần chưa gán để khớp các ô số.
- Báo cáo Telesales giữ nguyên số liệu; biểu đồ tròn tách thành thành phần dùng chung với trang Master.

**Không làm:** danh sách khách / tour trong báo cáo, xuất Excel (trang Tour đã có), mục tiêu tháng, báo cáo riêng cho từng Master (đã có ở Tour của tôi và Lịch sử).

## Capabilities

### New Capabilities
- `master-report`: số liệu tour, công và bán thêm theo từng Master.

### Modified Capabilities
- `sales-report`: hiện lại trong menu.

## Impact

- Không có migration; RLS hiện có đủ (`tour.view` đọc được tour và dòng dịch vụ, `tour.upsell` đọc được thẻ).
- Mới: `lib/master-report.ts` (+ test), `app/(app)/tour/report/{page.tsx,actions.ts}`, `components/reports/{master-report-view,donut,delta-hint}.tsx`.
- Sửa: `lib/{menu,permissions,assistant-knowledge}.ts`, `components/layout/app-shell.tsx`, `components/reports/{sales,telesales}-report-view.tsx`, `messages/*.json`.
