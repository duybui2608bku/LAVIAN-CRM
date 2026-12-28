## Quyết định

- **Một bảng, mỗi lượt một dòng, cột cố định cho 3 mục.** Tiêu chí cố định nên thống kê chỉ là `avg(sales_stars) group by sales_id`. Thêm tiêu chí sau này = thêm cột.
- **Chỉ server ghi.** Trang công khai gọi server action, action ghi bằng secret key. `anon` không có quyền gì trên bảng, nên không ai gọi thẳng API Supabase để chèn hay đọc.
- **Server kiểm lại người được chọn**: phải là Sales / Master đang hoạt động, không nhận id tuỳ ý.
- **Chống spam:** tối đa 20 lượt mỗi giờ từ một mạng. Để mức này vì khách ở cơ sở dùng chung Wi-Fi. Chỉ lưu mã băm của IP (HMAC với khoá server), không lưu IP.
- **`sales_id`, `master_id` cho phép null, xoá tài khoản thì về null:** đánh giá không mất theo nhân viên. Việc bắt buộc chọn do server kiểm.
- **Đường dẫn `/review`, không phải `/rating`:** tránh nhầm với `/ratings` trong CRM.
- **Bỏ đuôi "KTV" trong tên hiện cho khách:** đây là chữ viết tắt nội bộ tiếng Việt.
