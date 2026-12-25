## Why

Quản trị viên muốn hỏi thẳng Trợ lý CRM "hôm nay quảng cáo tiêu bao nhiêu, chiến dịch nào ổn" thay vì mở trang Marketing rồi tự so từng dòng.

## What Changes

- Quản trị viên hỏi về quảng cáo Facebook theo kỳ bất kỳ (tối đa 92 ngày) hoặc theo tên chiến dịch.
- Trợ lý trả một câu tóm tắt và một thẻ kết quả: chi tiêu, tin nhắn, chi tiêu / tin nhắn, KH tiềm năng, đặt lịch, biểu đồ chi tiêu theo ngày, các chiến dịch chia nhóm Đang tốt / Nên xem lại / Bình thường / Chưa đủ dữ liệu.
- Khung chat có nút mở rộng trên máy tính.
- Thẻ kết quả lưu cùng câu trả lời, tải lại trang vẫn còn.

Không làm: bật / tắt / sửa chiến dịch qua chat; ROAS theo chiến dịch; mở cho vai trò khác.

## Capabilities

### New Capabilities

### Modified Capabilities
- `crm-assistant`: thêm tra quảng cáo Facebook cho quản trị viên.

## Impact

- Migration `20261225230000_assistant_card.sql` (cột `assistant_messages.card`). App chạy được khi chưa có cột, chỉ không lưu lại thẻ.
- `lib/assistant-ads.ts` (+ test), `lib/assistant{,-data,-server,-knowledge}.ts`, `components/layout/assistant{,-ads-card}.tsx`, `messages/*.json`.
