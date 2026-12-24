## Why

Khách tạo tay (không qua form SMAX) luôn được ghi nguồn Instagram, vì cột `customers.source` mặc định là `instagrams` và form không có ô chọn. Khách nhắn qua số WhatsApp chưa nối SMAX (vd 3637) bị đếm sai, và CRM không có chỗ sửa. Đo trên DB 23/12/2026: 91 khách không có hội thoại SMAX, 75 khách đang ghi Instagram; 18 khách do Sales tạo, có thể là khách tự đến.

## What Changes

- Form **Thêm khách** và phần **tạo nhanh khách mới** ở form Thêm lịch hẹn có ô **Nguồn**: WhatsApp / Instagram / Khác. Bắt buộc chọn, không chọn sẵn.
- **Sửa khách** chưa gắn hội thoại SMAX: đổi được nguồn. Khách có hội thoại SMAX: không hiện ô này, nguồn theo hội thoại.
- "Khác" (khách tự đến, người quen giới thiệu) lưu `null`, báo cáo Telesales đã có sẵn nhóm Khác.

**Không làm:** chọn số WhatsApp cụ thể (ghi ở Ghi chú); sửa hàng loạt khách cũ; nối WA 3637 với SMAX; đổi form SMAX.

## Capabilities

### New Capabilities
- `customer-source`: nguồn của khách tạo tay.

### Modified Capabilities

## Impact

- Không đổi DB.
- `lib/customer-options.ts`, `types/customer.ts`, `app/(app)/{customers,appointments}/actions.ts`
- `components/customers/{source-field,customer-dialog}.tsx`, `components/appointments/create-appointment-drawer.tsx`, `messages/*.json`
