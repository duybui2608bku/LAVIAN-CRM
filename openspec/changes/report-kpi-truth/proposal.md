## Why

Báo cáo đang cho số không dùng để quyết định được, và lỗi kết nối quảng cáo thì không ai biết:

- Phễu ở `/reports` xếp Tin nhắn → Data → **Đặt cọc → Đặt lịch**. Đặt cọc không phải bước bắt buộc, nên bước Đặt lịch ra tỉ lệ 230% (tháng 11) và 585% (tháng 12).
- Cùng chữ "Data" nhưng `/customers` cộng thêm Data từ sheet (`sheetDays`) còn `/reports` thì không: 606 và 436 cho cùng tháng 11.
- Không có "Đã đến" và "Mua" trong phễu, nên không thấy tỉ lệ chốt.
- Nguồn "Chỉ CRM" cho tháng 11 ra doanh thu 0 vì tiền thật nằm ở thẻ sheet đang ẩn; trang không nói gì.
- `/marketing`: Facebook lỗi thì phễu SMAX cũng mất theo vì chung một `Promise.all`. Không yêu cầu nào có giới hạn thời gian chờ; khoảng ngày không giới hạn.
- `sendMetaEvent` thiếu cấu hình thì bỏ qua im lặng, Meta báo lỗi thì chỉ ghi log máy chủ. Khách tạo tay trong CRM không gửi Lead.
- Token SMAX, Pancake, Facebook đều có hạn; hết hạn thì trang mới báo lỗi.
- 6 Telesales đang làm việc chưa ghép ID SMAX nên cột hội thoại trống.

Các con số tháng lấy từ đợt rà soát 12/12/2026.

## What Changes

- Phễu: **Tin nhắn → Data → Đặt lịch → Đã đến → Mua**. Đặt cọc thành thẻ số riêng. Thêm tỉ lệ chốt = Mua / Đã đến.
- Một định nghĩa "Data" cho mọi trang. Data của sheet chỉ hiện khi chọn nguồn Sheet. **BREAKING** với quyết định 11/12 (`speed-up-list-loading` giữ số cũ của thẻ Data bằng `sheetDays`), cần sếp đồng ý.
- Kỳ có dữ liệu sheet mà nguồn đang chọn bỏ qua → dòng thông báo nêu số bị ẩn, bấm để chuyển nguồn. Báo cáo Telesales có nút Nguồn như trang Báo cáo.
- Gọi ra ngoài có giới hạn 15 giây; mỗi nguồn lỗi riêng, phần còn lại vẫn hiện; Marketing tối đa 92 ngày.
- Bảng `meta_events`: mỗi sự kiện gửi đúng 1 lần, có trạng thái. Admin thấy số lỗi và gửi lại được. Khách tạo tay có SĐT cũng gửi Lead.
- Token còn ≤ 5 ngày thì admin thấy cảnh báo.
- Chi tiêu quảng cáo và doanh thu khác tiền tệ → quy đổi bằng tỷ giá đang dùng ở phiếu tour, ghi rõ "quy đổi". Trang Người dùng đánh dấu Telesales chưa ghép SMAX.

**Không làm:** kho dữ liệu riêng, chạy nền định kỳ, gộp các trang báo cáo.

## Capabilities

### New Capabilities
- `report-kpi-truth`: một định nghĩa cho mỗi chỉ số, và lỗi nguồn dữ liệu luôn nhìn thấy được.

### Modified Capabilities

## Impact

- Migration: bảng `meta_events` (RLS: chỉ admin đọc; ghi bằng client quyền server).
- `lib/{kpi,reports,meta-capi,meta-customer,marketing,smax-messages,smax-threads,pancake,currency}.ts`, `app/(app)/{reports,marketing,customers,appointments,users}/…`, `app/lead-form/actions.ts`
- `components/reports/{reports-view,telesales-report-view}.tsx`, `components/customers/customer-pipeline.tsx`, `components/marketing/*`, `messages/*.json`
- Việc của anh/chị: kiểm danh sách tài khoản quảng cáo đang ghi cứng trong `lib/marketing.ts` đã đủ chưa; điền ID SMAX cho 6 Telesales.
