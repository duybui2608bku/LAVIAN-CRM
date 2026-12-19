## Why

Bảng "Liên hệ lại theo Telesales" (Follow up khách cũ) khó đọc; sếp muốn 1 bảng tổng hợp chuyển đổi khách mới / khách cũ theo từng Telesales.

## What Changes

- Bảng cuối trang Báo cáo Smax đổi tên **"Chuyển đổi theo Telesales"**, cột: **Tổng khách hàng** (= mới + cũ), **Khách mới**, **Khách cũ** (khách cũ quay lại), **Booking mới** (tỉ lệ / Khách mới), **Booking cũ** (tỉ lệ / Khách cũ), **Đã đến**.
- Bổ sung 19/12/2026: cột **Tổng đặt lịch** (`booking`) và **Tỉ lệ đến / đặt lịch** (`bookingShowUp / booking`). `bookingShowUp` = khách gắn Booking trong kỳ và gắn Purchase trong kỳ, từ ngày đặt trở đi; không tính khách chỉ có tag Purchase (phần lớn là khách cũ quay lại) nên tỉ lệ không vượt 100%.
- Số lấy từ báo cáo inbox sẵn có (`conversations`, `reEngaged`, `booking − bookingOld`, `bookingOld`, `showUp`) — cùng định nghĩa với thẻ số đầu trang, theo bộ lọc nguồn.
- Bỏ báo cáo Follow up riêng (`buildFollowupReport`, `FollowupTable`, khoá i18n `smaxFollowup`) — không còn nơi dùng.

## Impact

`lib/smax-inbox.ts` (+ test), `app/(app)/customers/smax-report/actions.ts`, `components/customers/smax-report-{view,tables}.tsx`, `messages/{vi,en}.json`. Không đổi DB.
