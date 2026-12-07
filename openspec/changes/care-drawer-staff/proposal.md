## Why

Trang CSKH thẻ liệu trình (`/care/cards`): người chăm khách không chỉ Telesales; cần thấy đủ người phụ trách (Telesales, Sales, Master) và **toàn bộ lịch trình tour** của khách ngay tại trang, không phải mở popup 360° nặng. Nút Gọi thừa (nhắn qua SMAX là chính).

## What Changes (người dùng yêu cầu 2026-12-03)

- Bỏ nút **Gọi** ở cột Liên hệ (còn chat SMAX / WhatsApp + ✓ Đã hỏi thăm).
- Cột **Telesales → Nhân viên**: 3 dòng Telesales · Sales (`customers.sales_id`) · Master (Master tour thật gần nhất — `latestMaster`). Bộ lọc "Tất cả nhân viên" khớp người ở bất kỳ vai trò nào; "Chưa phân" = chưa có Telesales.
- Bấm tên khách → **drawer CSKH** (thay popup 360°): SĐT + chat SMAX; các việc CSKH của khách kèm trạng thái; nhân viên phụ trách; **lịch trình tour** đầy đủ (mọi tour của thẻ hiệu lực: ngày giờ, Loại, DV, Master, trạng thái Đã làm / Đã nhận / Chờ nhận / Dự kiến, nhãn Upsale); nút **Hồ sơ 360°** cho người có quyền xem khách / lịch hẹn; nút Đã hỏi thăm khi có việc hỏi thăm.
- **DB:** RPC `journey_due_source` trả thêm `customers[].sales_id` = `customers.sales_id`, trống thì Sales của lịch hẹn gần nhất (Sales thường chỉ ghi ở lịch hẹn) — migration `20261203110000_care_source_sales.sql`.

## Impact

`supabase/migrations/20261203110000_care_source_sales.sql`, `lib/care.ts`, `app/(app)/care/cards/page.tsx`, `components/care/care-cards-table.tsx`, `messages/{vi,en}.json`.
