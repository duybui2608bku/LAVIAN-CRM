## Why

Quản trị viên muốn hỏi thẳng Trợ lý CRM các con số ("doanh thu tháng này", "tháng này bán được mấy thẻ combo") thay vì mở từng trang báo cáo. Trước đây trợ lý không đọc dữ liệu thật.

## What Changes

- Quản trị viên hỏi số lượng, tiền, xếp hạng, danh sách, so sánh kỳ về: thẻ, dịch vụ, tiền thu, lịch hẹn, khách, tour, nhân viên, nghỉ phép. Vai trò khác giữ nguyên như cũ.
- AI viết một câu SELECT, DB chạy ở chế độ chỉ đọc trên các view đã áp sẵn luật số liệu, mã điền số vào câu trả lời.
- Khung chat của quản trị viên có câu gợi ý hỏi số liệu.

Không làm: sửa dữ liệu qua chat; tên, SĐT khách (câu hỏi "khách nào" trả mã thẻ); chi tiêu quảng cáo, ROAS, hội thoại SMAX (không nằm trong DB); biểu đồ; mở cho Leader.

## Capabilities

### New Capabilities

### Modified Capabilities
- `crm-assistant`: thêm tra số liệu cho quản trị viên.

## Impact

- Migration `20261225210000_assistant_admin_data.sql` (schema `assistant`, role `assistant_reader`, hàm `assistant_query`), chạy TRƯỚC khi đưa bản app lên.
- `lib/assistant-data.ts` (+ test), `lib/assistant{,-server,-knowledge}.ts`, `components/layout/{assistant,app-shell}.tsx`, `app/(app)/layout.tsx`, `messages/*.json`.
