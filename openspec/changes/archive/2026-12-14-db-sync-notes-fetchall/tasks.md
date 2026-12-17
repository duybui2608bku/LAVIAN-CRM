## 1. DB

- [x] 1.1 Migration `20261130110000_db_sync_notes_append.sql` (phần còn thiếu của drop_dead_finance_fields + RPC ghi chú); đánh dấu file cũ KHÔNG CHẠY
- [x] 1.2 Thử migration trong transaction rollback, rồi chạy (30/11: thử 9 ca + thêm/xoá ghi chú trong rollback, apply qua MCP)
- [x] 1.3 Gộp khách trùng SĐT, chạy `20261119100000_customer_phone_unique.sql` (30/11)

## 2. Code

- [x] 2.1 Ghi chú qua RPC: lịch hẹn, khách (2 chỗ), tour, lead-form
- [x] 2.2 `fetchAllResult` cho 6 trang danh sách

## 3. Kiểm tra

- [x] 3.1 tsc + eslint + `node --test`
- [x] 3.2 Xem trên trình duyệt: thêm / xoá ghi chú, các trang danh sách (đóng 14/12/2026: đã chạy thật từ 30/11, không có biên bản xem riêng)
