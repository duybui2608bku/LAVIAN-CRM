## Why

Bảng "Liên hệ lại theo Telesales" (Follow up khách cũ) khó đọc; sếp muốn 1 bảng tổng hợp chuyển đổi khách mới / khách cũ theo từng Telesales.

## What Changes

- Bảng cuối trang Báo cáo Smax đổi tên **"Chuyển đổi theo Telesales"**, cột: **Tổng khách hàng** (= mới + cũ), **Khách mới**, **Khách cũ** (khách cũ quay lại), **Booking mới** (tỉ lệ / Khách mới), **Booking cũ** (tỉ lệ / Khách cũ), **Đã đến**.
- Số lấy từ báo cáo inbox sẵn có (`conversations`, `reEngaged`, `booking − bookingOld`, `bookingOld`, `showUp`) — cùng định nghĩa với thẻ số đầu trang, theo bộ lọc nguồn.
- Bỏ báo cáo Follow up riêng (`buildFollowupReport`, `FollowupTable`, khoá i18n `smaxFollowup`) — không còn nơi dùng.

## Impact

`lib/smax-inbox.ts` (+ test), `app/(app)/customers/smax-report/actions.ts`, `components/customers/smax-report-{view,tables}.tsx`, `messages/{vi,en}.json`. Không đổi DB.
