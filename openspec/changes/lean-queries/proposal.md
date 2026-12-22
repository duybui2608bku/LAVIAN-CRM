# Proposal: lean-queries

## Why
Rà mọi truy vấn DB: một số chỗ gọi lặp (hàm giá chạy cho từng tour, đọc cùng 1 lịch 3 lần khi đổi trạng thái, đọc khách từng người khi gửi lại sự kiện Meta) và tải cột không dùng.

## What
- `net_price`: `language sql` → `plpgsql`, công thức và quyền giữ nguyên. 285 tour: ~98 → ~36 ms (Tour, Thẻ, Lịch hẹn, Lịch sử tour).
- Đổi trạng thái / xác nhận lịch: 3 lượt đọc nối tiếp cùng 1 lịch → 1. Sửa ngày tour dự kiến: bớt 1 lượt.
- Báo cáo Telesales: 2 truy vấn lịch trùng nhau → 1.
- Gửi lại sự kiện Meta: khách đọc kèm danh sách, không đọc từng người. Ô cảnh báo Meta chỉ lấy 1 dòng thay vì 100.
- `fetchAll`: 1.005 khách từ 6 request còn 3.
- Bỏ cột không màn nào dùng: `created_by` + `performers` (lịch hẹn), `updated_at` + `deleted_at` (khách), `card_id` (dòng thẻ, khoản thu).

## Không làm
- Gộp khách vào truy vấn lịch hẹn: DB tốn như cũ (17,5 so với 15,5 ms), dữ liệu gần bằng.
- `services` / `profiles` `select *`: 30 và 20 dòng, tiết kiệm vài KB.
- Đọc SMAX lần lượt từng khách (Kiểm tra đặt lịch): cố ý, tránh giới hạn của SMAX.

Hành vi và giao diện không đổi nên không có delta spec.
