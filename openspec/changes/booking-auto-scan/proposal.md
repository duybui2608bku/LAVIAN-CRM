## Why

Chân dung nhanh và tóm tắt hội thoại chỉ tự có khi form SMAX tạo khách mới. Khách có sẵn được thêm Booking, hoặc Booking tạo trong CRM, thì phải bấm tay. Ngày 26/12/2026: 575 khách có lịch chưa huỷ, 553 khách chưa có bản tóm tắt.

## What Changes

- Mỗi lần tạo Booking (form SMAX hoặc Thêm lịch hẹn trong CRM), AI tự đọc hội thoại, lưu tóm tắt và điền Chân dung nhanh. Chạy nền, không làm chậm việc tạo lịch.
- Đọc mọi kênh của khách: hội thoại đang gắn, các số WhatsApp và Instagram khác có cùng SĐT, 30 tin gần nhất mỗi kênh. Nút Tóm tắt bằng AI cũng đọc như vậy.
- Không gọi AI khi khách chưa nhắn gì hoặc không có tin mới từ lần tóm tắt trước (AI trả phí theo token).

**Không làm:** quét lại khách đã Booking từ trước (chủ dự án chốt 26/12/2026: chỉ Booking mới), quét khi mở hồ sơ.

## Capabilities

### New Capabilities
- `booking-auto-scan`: AI tự quét hội thoại khi khách có Booking.

## Impact

- `lib/chat-summary.ts`, `app/(app)/appointments/actions.ts`, `app/(app)/customers/customer-360-actions.ts`, `app/lead-form/actions.ts`, `messages/*.json`, `lib/assistant-knowledge.ts`
- Không có migration.
