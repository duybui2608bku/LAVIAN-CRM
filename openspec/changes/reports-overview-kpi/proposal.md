# Báo cáo: ô số theo demo, KPI chỉnh được

## Why
Chủ dự án gửi demo và yêu cầu (30/12/2026) thay 16 ô số ở /reports. Các ô cũ ngang hàng nhau, không biết số nào đạt hay chưa đạt, và muốn có mục tiêu thì không có chỗ nhập.

## What Changes
- **Mục tiêu tháng:** thanh doanh thu tháng so với KPI, còn thiếu, cần đạt mỗi ngày, dự báo cuối tháng.
- **Hành trình khách hàng:** Tin nhắn, Booking, Lịch hẹn, Khách đến, Khách mua, Doanh thu; lọc theo bộ phận.
- **3 khối Marketing, Telesales, Sales:** 1 số chính và 6 số phụ mỗi khối.
- **Trải nghiệm khách hàng:** đánh giá từ link /review và Google Maps, số thẻ hoàn tiền.
- **KPI chỉnh được:** quản trị viên đặt theo tháng cho 23 chỉ số, để trống là không đặt. Tháng sau tự lấy lại KPI của tháng gần nhất.
- Hủy và Đổi lịch tách thành 2 số, chia cho mọi lịch có ngày hẹn trong kỳ (trước chia Booking). Không đến cũng vậy.
- Màu theo hệ thống: Marketing cam, Telesales tím, Sales hồng (demo dùng tím, xanh dương, hồng).

## Không làm
- Khiếu nại, Chưa xử lý, Tỷ lệ khiếu nại, Công nợ quá hạn trong demo: CRM chưa ghi các dữ liệu này nên không hiện số minh họa.
- Không đổi phễu, biểu đồ Theo ngày, các bảng bên dưới.

## Impact
- DB: bảng mới `report_kpis` (`20261230150000_report_kpis.sql`), chạy trước khi đưa bản mới lên.
- `lib/{reports,report-kpi,ratings}.ts`, `app/(app)/reports/*`, `components/reports/*`, `messages/*.json`, chatbot.
- Bổ sung spec nền `kpi-definitions`.

## Sửa lại (30/12/2026, sau khi lên trang thật)
Chủ dự án gửi demo mới: chỉ giữ thanh Mục tiêu tháng, bỏ Hành trình khách hàng và 3 khối. Trải nghiệm khách hàng giữ lại ở cuối, chưa có Khiếu nại, Chưa xử lý, Tỷ lệ khiếu nại vì CRM chưa ghi. Thay bằng 3 hàng Telesales, Sales, Marketing, mỗi hàng 7 ô; KPI còn 17 chỉ số.

Đối chiếu công thức demo với số tháng 12/2026 trên DB thật:
- Lịch hẹn theo ngày hẹn khớp: 594 = 368 đến + 59 hủy + 125 đổi + 41 không đến + 1 chưa tới giờ. Ô này không còn là con của Booking (bảng nhân viên Telesales vẫn giữ).
- Khách mua đổi sang đếm khách đến đã bán thẻ (325), không đếm thẻ tạo trong kỳ (328): Khách mua + Không mua = Khách đến, tỉ lệ chốt không vượt 100%. Áp dụng cả phễu, biểu đồ và bảng ngày của trang.
- Thực thu + Công nợ không bằng Doanh thu như demo, vì Thực thu gồm tiền trả cho thẻ tháng trước. Giữ định nghĩa đã chốt 26/12.
- Demo tính chi phí mỗi bước trên riêng khách từ quảng cáo. CRM chưa lưu khách nào đến từ quảng cáo nên vẫn chia cho mọi khách.

Chốt 31/12/2026: thanh Mục tiêu tháng nằm cùng hàng ô ngày, gọn 2 dòng; bánh răng cuối thanh thay nút Đặt KPI.

Chốt 31/12/2026: Trải nghiệm khách hàng đủ 8 ô như demo; Khiếu nại, Chưa xử lý, Tỷ lệ khiếu nại hiện "—" tới khi CRM có chỗ ghi khiếu nại.
