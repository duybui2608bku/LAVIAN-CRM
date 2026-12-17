# Chuông thông báo nhận tin ngay

## Why
Trang mở kênh realtime trước khi nạp xong phiên đăng nhập nên yêu cầu đăng ký đi không kèm token. DB từ chối (`invalid column for filter user_id`, 47 lần/ngày) và nhân viên phải tải lại trang mới thấy thông báo mới.

## What Changes
- Nạp phiên đăng nhập xong mới mở kênh thông báo.
- Rời trang trước khi nạp xong thì không mở kênh.

## Capabilities

### New Capabilities
- `staff-notifications`: chuông thông báo nhận tin mới ngay khi nhân viên đang mở CRM.

### Modified Capabilities

## Impact
- `components/layout/notification-bell.tsx`. Không đổi DB, quyền hay giao diện.
