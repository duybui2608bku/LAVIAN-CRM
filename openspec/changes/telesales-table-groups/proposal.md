# Bảng Hiệu suất nhân viên Telesales chia nhóm theo demo

## Why
Chủ dự án gửi bản demo (29/12/2026): bảng cần đọc theo dòng tin nhắn → Booking → kết quả lịch hẹn, có đủ Khách mua, Khách huỷ, Đổi lịch, Chưa đến.

## What Changes
Bảng ở trang Báo cáo Telesales và cuối trang Báo cáo có tiêu đề 2 tầng:

| Nhóm | Cột | Nguồn | Tỉ lệ chia cho |
|---|---|---|---|
| Tin nhắn | Tin nhắn mới, Tin nhắn cũ, Tổng tin nhắn | Khách SMAX theo tag tên (Data, Follow-up trước đây) | Tổng tin nhắn |
| Booking | Booking mới / cũ / Tổng Booking | Lịch CRM tạo trong kỳ | Tin nhắn mới / cũ / Tổng tin nhắn |
| Kết quả lịch hẹn | Lịch hẹn, Khách đến, Khách huỷ, Đổi lịch, Chưa đến | Lịch CRM có ngày hẹn trong kỳ | Lịch hẹn |
| | Đến trong ngày | như cũ | Tin nhắn mới (giữ như cũ) |
| | Khách mua | khách đến mà lịch có thẻ (`soldAppointmentIds`) | Khách đến |

- Bỏ cột KH đến / Booking, KH đến / Data, Voucher.
- Báo cáo Telesales: bảng rộng hết trang, biểu đồ nguồn chuyển lên hàng phễu, xu hướng.

## Không làm
- Nhóm Trạng thái (Tiềm năng, Liên hệ lại, Chờ 24 giờ, Spam) trong demo: chủ dự án bỏ, chỉ muốn dữ liệu CRM.
- Không gộp Huỷ và Đổi lịch: mỗi lịch đúng một kết quả, 4 cột cộng lại bằng Lịch hẹn.
- Không đổi DB, không đổi các ô số và biểu đồ.

## Impact
- `lib/telesales-report.ts` (+ test), `app/(app)/reports/telesales/actions.ts`, `components/reports/telesales-report-view.tsx`, `lib/assistant-knowledge.ts`, `messages/*.json`.
