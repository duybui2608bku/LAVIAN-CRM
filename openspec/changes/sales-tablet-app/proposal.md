## Why

Sales làm việc tại quầy bằng **tablet** (iPad / Android tab, cảm ứng). Trang chính của Sales — Quản lý bán hàng
(`/appointments`) — là bảng rộng ~2000px: trên tablet phải cuộn ngang, icon nhỏ, nút sửa ẩn sau hover, mỗi thao tác
(khách đến → chọn Sales → lưu) mất 4–5 chạm. Shell chỉ đổi sang kiểu app dưới 768px nên iPad dọc vẫn mang sidebar 240px;
manifest PWA khoá dọc nên cài lên tablet không xoay ngang được. Mục tiêu: dùng như một ứng dụng.

## What Changes

- **Quản lý bán hàng trên thiết bị cảm ứng = hàng đợi thẻ** (máy có chuột giữ bảng như cũ):
  - Mỗi lịch hẹn 1 thẻ: giờ to, trạng thái, tên (chạm → 360°), SĐT · nhóm DV, ghi chú Telesales gần nhất,
    nhân sự, thẻ liệu trình + công nợ.
  - **Nút chính theo ngữ cảnh** (cao 40px, full width): Chưa đến → **Khách đã đến** (1 chạm: đặt Đã đến + gán Sales là
    mình nếu mình thuộc bộ phận Sales, không thì mở drawer); Đã đến chưa có thẻ → **Bán thẻ**; có thẻ còn nợ → **Thu tiền**
    (mở thẻ); còn lại → **Chi tiết**. Nút phụ: Ghi chú Sales (số đếm), Tin nhắn SMAX, Mở drawer.
  - Lưới 1 cột (điện thoại) / 2 cột (tablet) / 3 cột (màn rộng). Ngày đang lọc là 1 ngày → sắp theo giờ tăng dần.
- **Chip lọc trạng thái có số đếm** (Tất cả · Chưa đến · Đã đến · Đang thực hiện · Đã thực hiện · …) thay ô select trên cảm ứng.
- **Mặc định Hôm nay** trên cảm ứng (không có `?customer=`); nút Hôm nay / Ngày mai sáng lên khi đang chọn.
- **Tự làm mới** khi quay lại app sau ≥ 60 giây (tablet để mở cả ngày, Telesales thêm lịch mới).
- **Shell:** thanh trên + thanh tab dưới dùng tới `< lg` (1024px) thay vì `< md` → iPad dọc như app, ngang giữ sidebar.
- **Manifest:** bỏ `orientation: "portrait"` để tablet xoay ngang được khi cài PWA.

## Impact

- `components/appointments/appointments-manager.tsx`, `components/appointments/appointment-board.tsx` (mới),
  `components/layout/app-shell.tsx`, `app/manifest.ts`, `messages/{vi,en}.json`.
- Không đổi DB, không đổi server action (dùng `patchAppointment` sẵn có — server vẫn kiểm quyền + luật trạng thái).
