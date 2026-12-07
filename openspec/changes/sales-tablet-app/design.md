## Quyết định

- **Chọn chế độ theo thiết bị, không theo bề rộng:** `useIsTouch() || useIsMobile()` → thẻ. Laptop màn nhỏ vẫn có bảng
  (chuột cuộn ngang được); tablet cắm bàn phím/chuột vẫn là cảm ứng → thẻ. Không thêm nút chuyển Bảng/Thẻ (YAGNI).
- **Component riêng `AppointmentBoard`** thay vì nhồi vào `DataTable` CardList: CardList chung kiểu "nhãn : giá trị"
  (10 cột → thẻ rất dài), còn hàng đợi Sales cần bố cục và nút hành động riêng. Board chỉ nhận dữ liệu đã lọc + callback
  mở drawer/thẻ/ghi chú có sẵn của `AppointmentsManager` — không nhân đôi logic.
- **Khách đến 1 chạm:** gọi `patchAppointment(id, { visit_status: "arrived", sales_id })` — `sales_id` = lịch đã có Sales
  thì giữ, chưa có thì gán người dùng hiện tại nếu họ thuộc bộ phận `sales`/`sales_leader`. Không xác định được Sales
  → mở drawer lịch (drawer đã có luật "Sales bắt buộc"). Server vẫn chạy `canSetVisitStatus` + `checkRules`.
- **Mặc định Hôm nay:** khởi tạo state lúc render đầu theo gợi ý cảm ứng (UA hint SSR = client lần đầu, không lệch hydrate).
- **Làm mới khi quay lại:** `visibilitychange` → `router.refresh()` nếu lần trước > 60s. Ngoại lệ có chủ đích của quy tắc
  "chỉ refresh ở nút Tải lại": không có action nào ở đây, chỉ chống dữ liệu cũ khi tablet mở cả ngày.
- **Shell md → lg:** chỉ đổi class trong `app-shell.tsx` (`max-md:` → `max-lg:`, `md:hidden` → `lg:hidden`). Không trang nào
  khác dựa vào breakpoint của shell.

## Rủi ro

- Laptop cửa sổ < 1024px giờ thấy thanh tab dưới — chấp nhận (vẫn dùng được, giống app).
- Thao tác 1 chạm đổi trạng thái → gửi sự kiện Meta ShowUp như khi đổi trong drawer (đúng nghiệp vụ, không phát sinh mới).
