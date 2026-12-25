# Chuông thông báo: 2 tab Chưa đọc / Đã đọc

## Why
Bảng thông báo trộn tin mới với tin cũ, mọi dòng trông giống nhau. Mở chuông là mọi tin thành đã đọc, nên tin chưa xử lý dễ bị trôi.

## What Changes
- Hai tab **Chưa đọc** (kèm số) và **Đã đọc**. Mở chuông vào Chưa đọc; không còn tin chưa đọc thì vào Đã đọc.
- Mở chuông **không** còn tự đánh dấu đã đọc. Bấm một tin thì tin đó thành đã đọc; có nút **Đọc tất cả**.
- Giao diện: nhóm theo Hôm nay / Hôm qua / Trước đó; tin chưa đọc chữ đậm, icon màu; tin đã đọc màu nhạt; bảng rộng hơn, thanh cuộn mảnh.
- Tải riêng tối đa 100 tin chưa đọc và 20 tin đã đọc mới nhất, để tin chưa đọc cũ không bị tin mới đẩy mất.

## Capabilities

### New Capabilities

### Modified Capabilities
- `staff-notifications`: cách đánh dấu đã đọc và cách chia danh sách.

## Impact
- `components/layout/notification-bell.tsx`, `lib/notifications.ts`, `messages/*.json`, `lib/assistant-knowledge.ts`.
- Không đổi DB: `read_at`, quyền sửa `read_at` và index đã có.
