## Why

Trang CSKH thẻ liệu trình (`/care/cards`) chưa có cái nhìn tổng: bao nhiêu khách chưa nhắn, bao nhiêu đã quá hạn… và chưa lọc được theo ngày.

## What Changes (người dùng yêu cầu 2026-12-03)

- **Bộ lọc ngày** (khoảng ngày, có mốc nhanh) trên thanh lọc: việc lọc theo **ngày mốc** của dòng (hỏi thăm / nhắc tour = ngày tour, liệu trình = ngày đến hạn); tab "Đã hỏi thăm" lọc theo ngày hỏi thăm. Trống = mọi ngày.
- **Thẻ thống kê** (5 thẻ) phía trên bảng, tính theo bộ lọc Loại việc + Nhân viên + Ngày (không phụ thuộc bộ lọc Thời hạn):
  - **Chưa nhắn** — hỏi thăm / nhắc tour chưa nhắn, còn hạn.
  - **Quá hạn nhắn** — hỏi thăm / nhắc tour chưa nhắn, đã quá hạn.
  - **Đã nhắn** — hỏi thăm / nhắc tour đã có tin Lavian trên SMAX.
  - **Liệu trình đến hạn** — kiểm tra Laser / Dặm đã tới hạn, chưa đặt lịch hẹn.
  - **Đã hỏi thăm (7 ngày)** — lượt ✓ Đã hỏi thăm.
- Không đổi DB / server: số liệu tính ở client từ dòng đã có.

## Impact

`components/care/care-cards-table.tsx`, `messages/{vi,en}.json`.
