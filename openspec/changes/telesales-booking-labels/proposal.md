# Bảng Telesales theo Booking, đổi chữ "đặt lịch" thành "Booking"

## Why
Sếp quen gọi "Booking", màn hình lại ghi "đặt lịch" (26/12/2026). Bảng Hiệu suất nhân viên Telesales ghi "Đã đến 37 - 64,9%" mà không nói chia cho số nào.

## What Changes
- Bảng Hiệu suất nhân viên Telesales (trang Báo cáo và Báo cáo Telesales):
  - "Lượt đặt lịch" → "Tổng Booking"; "Lượt đặt lịch mới / cũ" → "Booking mới / cũ".
  - "Đã đến" → "Khách đến / Booking": tỉ lệ = khách đến / Tổng Booking, thay cho khách đến / lịch có ngày hẹn trong kỳ. Ví dụ 37 khách đến, 49 Booking là 75,5% (trước: 64,9%).
  - Thêm cột "Khách đến / Data": phần trăm khách đến trên cột Khách SMAX. Dòng Tổng chỉ tính nhân viên có tag SMAX.
  - "Đến trong ngày" chỉ còn số, bỏ tỉ lệ.
- Tiếng Việt: mọi chỗ ghi "đặt lịch" trên màn hình đổi thành "Booking", gồm menu, trạng thái khách "Đã Booking", Báo cáo, Marketing, Báo cáo SMAX.
- Chatbot dùng cùng cách gọi, vẫn hiểu khi người dùng hỏi "đặt lịch".

## Không làm
- Không đổi "lịch hẹn" (tên của lịch khách tới phòng khám) và "đổi lịch".
- Không đổi cách đếm Booking, khách đến, Data. Không đổi DB.

## Lưu ý
Booking đếm theo ngày tạo, khách đến đếm theo ngày hẹn, nên tỉ lệ có thể hơn 100% ở kỳ ngắn.

## Impact
- `components/reports/telesales-report-view.tsx`, `lib/telesales-report.ts` (+ test), `lib/customer-options.ts`, `messages/*.json`, `lib/assistant-{knowledge,data}.ts`.
