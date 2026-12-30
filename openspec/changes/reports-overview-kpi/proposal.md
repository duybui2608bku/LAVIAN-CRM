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
