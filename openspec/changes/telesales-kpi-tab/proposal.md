# Hiệu suất cá nhân: tab KPI

## Why
Trang Hiệu suất cá nhân chỉ có số tuyệt đối, chưa đặt được mục tiêu cho Telesales. Chủ dự án gửi demo (31/12/2026): chia 2 tab Tổng quan và KPI, có modal đặt KPI, bỏ phần giao diện thừa trong demo; nhân viên chỉ xem số của mình và không đặt được KPI.

## What Changes
- Trang có 2 tab: Tổng quan (giữ nguyên) và KPI.
- Tab KPI theo tháng: 5 ô (Tin nhắn mới, Tổng Booking, Lịch hẹn, Khách đến, Khách đến / Tin nhắn mới) so với mục tiêu; bảng xếp hạng cả đội theo Điểm KPI.
- Modal Thiết lập KPI: quản trị viên đặt cho cả đội và từng người, theo tháng. Tháng chưa đặt lấy tháng gần nhất.
- Hoa hồng & thưởng tạm tính của tháng, nút Cách tính mở bảng mức và từng người. Chủ dự án gửi luật 31/12/2026.
- Việc cần làm: khách quá giờ hẹn, lịch sắp tới chưa xác nhận, khách quá hạn liên hệ, tin nhắn mới chưa trả lời. Bấm 3 dòng đầu mở đúng danh sách khách.
- Điểm KPI = trung bình % đạt của các chỉ số có mục tiêu, mỗi chỉ số tối đa 100%. Đối chiếu khớp số trong demo.

## Quyết định
- Lịch hẹn, Khách đến ở tab này đếm mọi lịch có ngày hẹn trong tháng, như ô số trang Báo cáo. Demo đặt mục tiêu Lịch hẹn (1.395) cao hơn Booking (1.240), nên không dùng được cách đếm "con của Booking" ở tab Tổng quan.
- Tin nhắn mới của cả đội lấy từ quảng cáo Facebook, từng người và hoa hồng lấy từ SMAX (chủ dự án chốt 31/12/2026). Facebook không chia theo nhân viên nên cộng từng người không bằng số cả đội. Facebook lỗi thì ô cả đội hiện "—" kèm cảnh báo, không tự thay bằng số SMAX.
- Hoa hồng cả đội = cộng từng người. Người chưa có số tin nhắn SMAX (không có tag, SMAX lỗi) hiện "—" chứ không tính là 0, để không trả thiếu mà không ai biết.
- Thay quyết định cũ "Telesales không xem tiền" riêng cho hoa hồng của chính họ; doanh thu vẫn không hiện.
- Lịch sắp tới chưa xác nhận đếm mọi ngày, không giới hạn trong tháng: cuối tháng vẫn phải xác nhận lịch đầu tháng sau.
- Bảng mới `telesales_kpis`, không dùng `report_kpis`: mục tiêu ở đây đặt theo từng người và do riêng quản trị viên đặt.

## Không làm
- Tab Công việc & AI, Kinh doanh, chọn Ngày / Tuần: coi là phần thừa của demo.

## Impact
- DB: `20261231150000_telesales_kpis.sql`, chạy trước khi đưa bản mới lên.
- `lib/telesales-kpi.ts` (+ test), `app/(app)/customers/performance/*`, `app/api/telesales-ad-messages/route.ts`, `components/reports/{performance-tabs,telesales-kpi-view,telesales-kpi-modal,telesales-income}.tsx`, `components/{appointments/bookings-manager,customers/potential-manager}.tsx`, `lib/{smax-inbox,date-presets}.ts`, `messages/*.json`, `lib/assistant-knowledge.ts`
