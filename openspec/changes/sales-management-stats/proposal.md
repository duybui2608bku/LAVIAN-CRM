## Why

Các ô số liệu ở Quản lý bán hàng chỉ có số tuyệt đối: không biết chiếm bao nhiêu phần, tăng hay giảm, và số tiền bị cắt trên màn hình hẹp.

## What Changes

- Đã đến, Hủy / Đổi lịch, Chưa đến hiện tỉ lệ trên Tổng khách hàng; Tổng thực thu, Còn phải thu hiện tỉ lệ trên Giá trị dịch vụ.
- So với kỳ liền trước cùng số ngày (chủ dự án chốt 25/12), như Báo cáo Sales. Ô Chưa đến không so: lịch hôm nay luôn nhiều khách chưa đến hơn ngày đã qua.
- Ô số tiền tự viết gọn khi hẹp.
- 26/12: tỉ lệ nằm cạnh số, làm tròn ("5 - 19%"), bỏ dòng "18,5% của Tổng khách hàng". Thêm ô Khách mua (lịch đã bán thẻ) và Trung bình đơn (Giá trị dịch vụ / Khách mua). Máy tính xếp 2 hàng: 5 ô khách, 4 ô tiền.
- 26/12: tạm bỏ tỉ lệ ở ô Khách đã đến, chỉ hiện số. Các ô khác giữ nguyên.
- 26/12: bỏ hết tỉ lệ cạnh số ở các ô còn lại. Mũi tên so với kỳ trước giữ nguyên.
- 27/12: còn 8 ô, máy tính và iPad để ngang xếp 1 hàng. Giá trị dịch vụ đổi tên thành Doanh thu, có chỉ số phụ Upsale; ô Còn phải thu bỏ, thành chỉ số phụ Phải thu ở ô Tổng thực thu.
- 31/12: 12 ô theo demo của chủ dự án, 2 hàng. Hàng 1 là tiền: Doanh thu, Thực thu, Công nợ, AOV, Upsale (tính mọi lịch) và ô Khách cũ (doanh thu, số lịch, số đến của khách cũ, màu cam như chấm khách cũ). Hàng 2 chỉ đếm khách mới: Lịch hẹn khách mới, Khách đến, Khách mua, Khách huỷ, Khách đổi lịch, Chưa đến. Bỏ ô Tổng khách hàng và các chỉ số phụ.

**Không làm:** viết gọn tiền ở bảng và ở trang khác.

## Capabilities

### New Capabilities
- `sales-management-stats`: các ô số liệu ở Quản lý bán hàng.

## Impact

- `components/appointments/appointments-manager.tsx`, `components/common/fit-rupiah.tsx`, `components/reports/delta-hint.tsx`, `lib/{currency,cards,appointments,sales-report,assistant-knowledge}.ts`, `messages/*.json`
- Không có migration.
