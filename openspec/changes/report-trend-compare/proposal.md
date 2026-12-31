# Biểu đồ Theo ngày: tab kỳ riêng, so sánh nhiều chỉ số

## Why
Chủ dự án phản ánh (26/12/2026): lọc trang Báo cáo "Hôm nay" thì biểu đồ Theo ngày chỉ còn 1 cột phủ kín khung, không xem được gì. Biểu đồ cũng chỉ hiện 1 chỉ số mỗi lần, muốn đặt Tin nhắn cạnh Booking thì phải bấm qua lại.

## What Changes
- Biểu đồ có tab kỳ riêng: Hôm nay, Hôm qua, Tuần này, Tuần trước, 7 ngày. Bấm tab chỉ đổi biểu đồ, ô số, phễu và bảng giữ theo ô ngày của trang.
- Chưa bấm tab thì biểu đồ theo ô ngày của trang; trang đang lọc 1 ngày thì biểu đồ hiện 7 ngày kết thúc ở ngày đó. Đổi ô ngày của trang thì bỏ tab đã bấm.
- Chọn 1 đến 3 chỉ số cùng lúc, cột đứng cạnh nhau theo ngày. Mặc định Tiềm năng, Booking và Đã đến (26/12, trước là Tin nhắn và Booking). Bỏ bớt chỉ số thì các chỉ số còn lại giữ màu.
- 26/12: trang Báo cáo mở ra ở Hôm nay (trước là 7 ngày), biểu đồ mở sẵn tab 7 ngày.
- Số đếm dùng chung một thang. Chỉ số tiền (Chi tiêu, Doanh thu) nằm khung riêng bên dưới, cùng trục ngày, đổi về cùng loại tiền; không vẽ hai thang trong một khung.
- Cột có bề rộng tối đa nên 1 ngày không còn phủ kín khung.
- 26/12: tiêu đề, chỉ số và tab kỳ nằm trên 1 hàng: hàng nút chỉ số đổi thành ô chọn có nhãn màu, tối đa 3. Khung hẹp thì tab kỳ thành ô chọn; điện thoại thì ô chỉ số xuống hàng dưới. Bỏ tab 30 ngày; muốn xem kỳ dài thì đổi ô ngày của trang.
- 31/12: ô chọn có thêm Lịch hẹn = Booking tạo ngày đó và hẹn trong kỳ, xếp vào ngày tạo, luôn là con của Booking (chủ dự án chốt; trước đó đếm mọi lịch theo ngày hẹn).
- 26/12: số trên cột hiện theo chỗ trống thật (nằm ngang, hẹp thì xoay dọc) thay cho ngưỡng 14 cột, nên 7 ngày với 3 chỉ số vẫn có số.
- 26/12: biểu đồ dài hơn 14 ngày (30 ngày, trọn tháng) thì trên máy tính thẻ phễu và biểu đồ tròn thu hẹp (tỉ lệ 3-6-3 thành 2-8-2), vòng tròn nhỏ hơn, nhường chỗ cho cột. Kỳ ngắn giữ như cũ.

## Không làm
- Không chia theo giờ: tab Hôm nay, Hôm qua là 1 nhóm cột.
- Không đổi cách tính chỉ số nào, không đổi DB, không đổi biểu đồ ở Báo cáo Telesales.

## Impact
- `components/reports/{trend-section,reports-view,report-breakdown,donut}.tsx`, `app/(app)/reports/actions.ts` (`getTrend`, tách `loadDaily`), `lib/reports.ts` (`trendRange`), `messages/*.json`, `lib/assistant-knowledge.ts`.
