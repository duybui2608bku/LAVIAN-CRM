# Proposal: sheet-legacy-import

## Why

- Toàn bộ lịch sử khách, lịch hẹn và doanh thu trước khi có CRM (và cả phần ghi song song sau 19/10/2026) nằm trong 1 Google Sheet 48 tab. Sales / Master / CSKH mở hồ sơ 360° không thấy khách đã làm gì, trả bao nhiêu, còn nợ không.
- Báo cáo doanh thu trên CRM chỉ có từ 04/12/2026 (10 thẻ). Các tháng trước không so sánh được.
- Dữ liệu sheet bẩn: SĐT 4 kiểu (`812-…`, `0811-…`, `8.1200001111E10`, kèm `IG:`), ngày là số serial Excel hoặc `1/11` không có năm, tiền nằm trong ô chữ tự do, 1 giao dịch chép ở 2–3 tab.

## What Changes

- **Bộ chuẩn hoá offline** (script Python, chạy trên máy, không phải code app): đọc file xlsx → chuẩn hoá SĐT / ngày / dịch vụ / nhân viên → gộp theo SĐT → bóc ô KETERANGAN thành thẻ → xuất bộ file sạch + **báo cáo bất thường** để người dùng duyệt trước khi đẩy.
- **Chỉ import khách đã đặt lịch / đã đến** (có trong tab JANJI TEMU/TAMU, Janji…, LỊCH HẸN, CS DATA…, CUST ARA) — ước tính ~3.900 SĐT. Lead chỉ nhắn tin (tab DATA…) KHÔNG import.
- **Khách đã có trong CRM (gộp theo SĐT):** không ghi đè thông tin hiện tại; chỉ điền ô đang trống + thêm thẻ / lịch sử cũ.
- **Doanh thu → thẻ liệu trình thật** (`treatment_cards` + `items` + `payments`), đánh dấu **nguồn sheet**: mã thẻ tiền tố `SH`, tag "Từ sheet", chỉ xem (không thu thêm, không hoàn, không tạo tour, không vào hàng đợi CSKH / lộ trình). Lấy cả giao dịch sau 19/10/2026; giao dịch trùng với thẻ đã nhập tay trên CRM bị loại và ghi vào báo cáo.
- **Lịch sử buổi làm** (Sulam baru, Laser 1…4, Retouch, plasma…) lưu kèm khách dạng chỉ xem, hiện trong hồ sơ 360°. Không tạo tour thật.
- **Lịch hẹn cũ** (mỗi dòng tab lịch hẹn) → `clinic_appointments` đánh dấu nguồn sheet, để báo cáo các tháng cũ có số lượt hẹn / lượt đến.
- Mỗi dòng import mang `sheet_ref` (tab!dòng) → chạy lại không nhân đôi, xoá được cả lô nếu cần.

## Capabilities

### New Capabilities
- `legacy-import`: chuẩn hoá + import dữ liệu sheet, đánh dấu nguồn, chạy lại an toàn, hoàn tác theo lô.

### Modified Capabilities
- `treatment-cards`: thẻ nguồn sheet chỉ xem, bị loại khỏi lộ trình tour / CSKH / hoa hồng Sales.
- `customer-360`: hiện lịch sử buổi làm cũ + tag nguồn sheet trên thẻ.

## Impact

- `supabase/migrations/20261207100000_sheet_legacy_import.sql` (cột `sheet_ref`, `customers.sheet_sessions`, guard chỉ xem) — chạy tay
- `scripts/sheet-import/` (Python: `normalize.py`, `build_sql.py`, bảng ánh xạ `mappings.yaml`) — không đóng gói vào app
- `lib/cards.ts`, `lib/care.ts`, `lib/reports.ts` (bỏ thẻ sheet khỏi lộ trình / CSKH / hoa hồng)
- `components/cards/*`, `components/customers/customer-360/*` (tag "Từ sheet", ẩn nút thao tác, khối lịch sử buổi làm)
- `messages/{vi,en,id}.json`
- Dữ liệu production: thêm ~3.500 khách, vài nghìn thẻ + thanh toán, vài nghìn lịch hẹn (số chính xác có sau bước chạy thử)
