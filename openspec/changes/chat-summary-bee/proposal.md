## Why

Cửa sổ Tin nhắn chỉ hiện bản tóm tắt AI đã có. Chưa có thì nhân viên phải mở hồ sơ 360° để tạo. Phần tóm tắt còn gọi Claude, trong khi Kiểm tra booking và Trợ lý CRM đã dùng Beeknoee.

## What Changes

- Cửa sổ Tin nhắn: chưa có bản tóm tắt thì có nút **Tóm tắt bằng AI**, tạo xong hiện ngay tại chỗ.
- Tóm tắt hội thoại, tự tóm tắt khi lead-form tạo khách, tách chân dung từ ghi chú: gọi Beeknoee thay Claude.
- Che SĐT, email, link, dãy số dài trước khi gửi AI, như Kiểm tra booking.
- Gỡ `@anthropic-ai/sdk` và `ANTHROPIC_API_KEY`.

**Không làm:** model dự phòng, tự tóm tắt khi mở cửa sổ (tốn phí mỗi lần xem).

## Capabilities

### New Capabilities
- `customer-chat-summary`: tạo bản tóm tắt AI hội thoại của khách.

### Modified Capabilities

## Impact

- Không đổi DB. Bản tóm tắt cũ giữ nguyên.
- `lib/chat-summary.ts`, `app/lead-form/actions.ts`, `components/appointments/messages-modal.tsx`, `messages/*.json`, `lib/assistant-knowledge.ts`, `package.json`, `.env.example`
