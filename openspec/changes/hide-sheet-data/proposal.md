## Why

Nhân viên nhập khách thì bị báo số đã có, hoặc thấy khách đã có thẻ, vì 3.470 khách và 1.966 thẻ nhập từ Google Sheet cũ vẫn nằm trong hệ thống. Công tắc "Hiện dữ liệu sheet cũ" chỉ ẩn ở danh sách: ô tìm kiếm, ô chọn khách, hồ sơ 360°, cảnh báo lúc bán thẻ và kiểm tra trùng số vẫn lộ ra. Chủ dự án chốt ngày 16/12/2026: tạm tắt sheet, coi như chưa nhập.

## What Changes

- Cờ `SHEET_ENABLED = false` ở `lib/sheet-data.ts`. Đang tắt thì mọi nơi bỏ qua dòng có `sheet_ref`: danh sách, ô tìm, ô chọn khách, hồ sơ 360°, lịch sử lịch hẹn, cảnh báo thẻ sheet, ghi chú "[Sheet]", báo cáo.
- Ẩn công tắc "Hiện dữ liệu sheet cũ" và ô chọn nguồn ở hai trang báo cáo (luôn là CRM).
- Số điện thoại của khách chỉ có trên sheet được nhập lại như khách mới, ở CRM và ở form lead.
- 18 khách sheet đã có lịch hoặc thẻ trên CRM chuyển thành khách CRM để không bị ẩn theo.

Không làm: xoá dữ liệu sheet, gộp khách trùng, đổi thẻ sheet đã bấm "Dùng tiếp".

## Capabilities

### Modified Capabilities
- `customers-lead-form`: số điện thoại chỉ tính trùng với khách CRM khi đang tắt sheet.
- `treatment-cards`: thẻ sheet không hiện khi đang tắt sheet.
- `kpi-definitions`: báo cáo chỉ còn nguồn CRM khi đang tắt sheet.

## Impact

- Migration `20261216100000_hide_sheet_data.sql`: chuyển 18 khách; thu hẹp 2 index số điện thoại và index lịch cùng giờ; `journey_due_source` (CSKH) không tính lịch sheet là đã hẹn.
- `lib/{sheet-data,sheet-data-server,customers}.ts`, các trang khách, lịch hẹn, báo cáo, form lead, `components/layout/app-shell.tsx`.
- Báo cáo nguồn CRM tăng nhẹ ở các tháng có ngày tạo của 18 khách (10 khách ở tháng 12, 2 khách ở tháng 11).
