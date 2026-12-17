# Thiết kế

`supabase.realtime.setAuth()` không tham số lấy phiên hiện tại (tự làm mới nếu hết hạn). Chờ xong mới tạo kênh và `subscribe()`.
Tạo kênh bên trong bước chờ, không tạo trước, vì `supabase.channel()` trả lại kênh cũ cùng tên khi React chạy effect hai lần.

Không chọn: nới quyền đọc `notifications` cho khách chưa đăng nhập (lộ dữ liệu); tự hỏi DB định kỳ (tốn truy vấn).
