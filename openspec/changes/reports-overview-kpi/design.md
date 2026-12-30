# Thiết kế

- **Bảng `report_kpis (month, metric, target)`**, khoá (month, metric). `metric` không ràng buộc danh sách ở DB: thêm chỉ số chỉ sửa `KPIS` ở `lib/report-kpi.ts`. `target` null = tháng đó thôi đặt KPI (khác với không có dòng = lấy tháng trước).
- **Chỉ số cộng dồn** (doanh thu, tin nhắn…) đặt theo tháng, xem kỳ ngắn hơn thì chia theo số ngày. **Tỉ lệ và trung bình** so thẳng, lấy KPI của tháng cuối kỳ.
- **Mục tiêu tháng** theo tháng của ngày cuối kỳ đang lọc, luôn tính từ ngày 1 đến hôm nay. Dự báo = doanh thu ÷ số ngày đã qua × số ngày của tháng.
- **Lịch hẹn** (`due`): mọi lịch có ngày hẹn trong kỳ, là mẫu số của Khách đến và Không đến.
- **Khách mới** (Booking mới, % Khách đến / Tin nhắn): khách tạo cùng kỳ, giống biểu đồ tròn Khách mới / Khách cũ. `buildDays` tách kỳ đang xem và kỳ trước.
- **Đánh giá:** `ratings` lấy trung bình 3 mục sao; từ 4 là tốt, từ 2 trở xuống là xấu. RLS chỉ cho quản trị viên đọc nên server dùng admin client sau khi kiểm quyền, chỉ trả số đếm.
- KPI lỗi (vd chưa chạy migration) thì trang vẫn chạy, chỉ báo ở khối mục tiêu.
