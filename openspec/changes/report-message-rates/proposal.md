# Trang Báo cáo: tỉ lệ cạnh số

## Why
Chủ dự án muốn thấy ngay mỗi bước đạt bao nhiêu phần trăm số tin nhắn, và bỏ dòng ROAS, tỷ giá dưới ô Doanh thu (26/12/2026).

## What Changes
- Ô Data, Đặt cọc, Đặt lịch, Đã đến, Mua hiện thêm phần trăm cạnh số = số đó / Tin nhắn. Quảng cáo lỗi hoặc 0 tin nhắn thì không hiện.
- Bỏ dòng "ROAS … = Doanh thu / Chi tiêu · Quy đổi 1 IDR = … VND" ở ô Doanh thu. Cách quy đổi tiền không đổi.
- Bảng Chi tiết từng ngày hiện 7 ngày gần nhất, còn lại mở bằng nút "Xem thêm"; đổi kỳ thì thu gọn lại. Dòng Tổng luôn tính cả kỳ.
- Bảng Chi tiết từng ngày: 5 cột đó cũng kèm phần trăm so với Tin nhắn của ngày; bỏ cột Chi tiêu / Data (ô số cũng bỏ, chủ dự án chốt 26/12/2026); thêm cột %Ads = Chi tiêu / Doanh thu, đổi về cùng loại tiền.
- Ô số và các bảng hiện tỉ lệ một kiểu "X - X%" (`CountShare`).
- Bảng Hiệu suất nhân viên Telesales (trang Báo cáo và Báo cáo Telesales): bỏ cột Tỉ lệ đặt lịch, đưa tỉ lệ (Lượt đặt lịch mới / Khách SMAX) vào cột Lượt đặt lịch mới; Đến trong ngày kèm tỉ lệ trên Đã đến. Lượt đặt lịch cũ kèm tỉ lệ trên Khách SMAX (chủ dự án chốt 26/12/2026).
- Thêm ô Trung bình đơn = Doanh thu / Mua. Thêm ô %Ads = Chi tiêu / Doanh thu. Ô số xếp 2 hàng (đổi lại 26/12): hàng trên 5 ô quảng cáo và tiền (Chi tiêu, Tin nhắn, Tiềm năng, Doanh thu, Trung bình đơn), hàng dưới 5 ô Booking, Đặt cọc, Đã đến, Đến trong ngày, Mua. Vùng nội dung hẹp hơn 900px và điện thoại: 2 ô mỗi hàng.
- Ô Doanh thu gộp luôn %Ads (chủ dự án chốt 26/12/2026): "632.160.000 ₫ - 10,8% Ads", dòng dưới có mũi tên của cả hai số.
- Ô Tin nhắn gộp luôn Chi tiêu / Tin nhắn (chủ dự án chốt 26/12/2026): "1.396 - 48.913 ₫ / tin nhắn", dòng dưới có mũi tên so kỳ trước của cả hai số. Bảng Chi tiết từng ngày vẫn 2 cột riêng.
- Ô Đến trong ngày = khách đã đến mà lịch được tạo đúng ngày hẹn, cùng cách tính bảng Telesales. Chỉ hiện số, không có ở bảng Chi tiết từng ngày. Đặt lịch đứng trước Đặt cọc, ở ô số, bảng ngày và biểu đồ.
- Cột Data ở bảng Telesales đổi tên thành "Khách SMAX" để không nhầm với ô Data (khách tạo trong CRM). Cách tính không đổi.
- Phễu: mọi bước chia cho Tin nhắn, không chia bước liền trước (chủ dự án chốt 26/12/2026); Tỉ lệ chốt ở ô Mua giữ nguyên.
- 31/12/2026: bảng Chi tiết từng ngày làm lại theo demo của chủ dự án, thay các ý về bảng này ở trên. Kỳ riêng (tháng, quý, tùy chọn), mặc định tháng này; cột chia nhóm Marketing, Telesales, Sales, tiêu đề nền xám, không tô màu; ngày tăng dần, hiện hết các ngày trong kỳ (không cuộn trong bảng), mỗi cột có vạch dọc, tiêu đề 1 dòng, dòng tổng ở cuối bảng. Bỏ cột Tiềm năng, Booking có cọc và phần trăm dưới số. Không có ô chọn tiền tệ: theo loại tiền ở header. % Khách đến / Tin nhắn là cột cuối đứng riêng ngoài 3 nhóm, căn giữa, chữ tím, như cột Khách đến / Data của bảng Telesales.

## Impact
- `components/reports/{reports-view,telesales-report-view,count-share}.tsx`, `lib/reports.ts`, `messages/*.json`, `lib/assistant-{knowledge,data}.ts`. Không đổi DB.
