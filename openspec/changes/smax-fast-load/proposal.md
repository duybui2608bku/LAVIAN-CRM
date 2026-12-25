# Tải hội thoại SMAX nhanh hơn

## Why
Báo cáo SMAX xem 1 tuần phải chờ lâu. Hai nguyên nhân đo được ngày 25/12/2026: (1) tải Instagram 30 ngày trước và đọc tin nhắn để tìm SĐT, 43 lượt gọi, chiếm khoảng 3/4 thời gian; (2) SMAX treo ngẫu nhiên khoảng 1/30 lượt gọi trong 6–10 giây, cả trang phải chờ lượt đó.

## What Changes
- Báo cáo SMAX gộp khách Instagram ↔ WhatsApp bằng 1 lượt "Instagram có SĐT" thay cho 43 lượt.
- Lượt gọi danh sách hội thoại quá 2,5 giây chưa trả lời thì gọi thêm một lượt song song, lấy lượt về trước. Áp dụng cho Báo cáo SMAX, cột Data của Telesales, Marketing.
- Không đổi định nghĩa số liệu. Khách Instagram gõ SĐT trong tin mà SMAX không nhận ra thì không còn được gộp: tuần 19–25/12 lệch 5 trên 1.829 khách mới, 3 trên 1.401 khách cũ quay lại, 1 trên 167 khách đến.

## Impact
- `lib/{smax-threads,hedge}.ts`. Không đổi DB, không đổi giao diện. Marketing giữ cách gộp cũ.
