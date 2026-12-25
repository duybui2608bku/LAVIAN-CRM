## Why

Lead form điền sẵn SĐT từ `customer.phone` của SMAX. SMAX ghi ô này theo số khách gõ trong tin nhắn, kể cả khi khách chỉ hỏi về số của Lavian. Ngày 24/12/2026 một khách bị lưu bằng số WhatsApp của Lavian, sau đó có thêm một khách và một lịch hẹn trùng. Khi SMAX không có số, Telesales gõ tay và gõ thiếu số.

Đo trên DB 24/12/2026: 689 khách có hội thoại WhatsApp riêng, tất cả đều có số đang chat trong dữ liệu SMAX gửi; 16 khách đang lưu số khác số đang chat.

## What Changes

- Hội thoại WhatsApp riêng: ô SĐT điền sẵn **số đang chat**. Instagram, nhóm WhatsApp, tài khoản ẩn số (`@lid`): vẫn theo số SMAX lưu.
- Khách đã có trong CRM: ô SĐT hiện **số đang lưu ở CRM**, nên bấm Cập nhật không ghi đè số đã sửa.

**Không làm:** sửa số của 16 khách cũ; khoá ô SĐT (Telesales vẫn đổi được khi khách cho số khác).

## Capabilities

### New Capabilities

### Modified Capabilities
- `customers-lead-form`: SĐT điền sẵn ở lead form.

## Impact

- Không đổi DB.
- `lib/phone.ts` (+ test), `components/lead-form/lead-form.tsx`, `app/lead-form/actions.ts`
