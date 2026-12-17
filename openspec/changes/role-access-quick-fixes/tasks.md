## 1. Lỗi chặn việc

- [x] 1.1 Regex Tạo nhanh + test hàm nhận diện SĐT
- [x] 1.2 Quyền người giới thiệu: 2 action + policy `referrers` (`20261212130000_role_access_quick_fixes.sql`, đã chạy 12/12/2026)
- [x] 1.3 `getAppointmentLogs`, `getTourHistory`: `requireAnyPermission`

## 2. Đường đi nhanh hơn

- [x] 2.1 Thông báo Telesales kèm `?customer=`
- [x] 2.2 Nút Đặt lịch ở Đến hạn liệu trình (dùng lại `CreateAppointmentDrawer`)

## 3. Giao diện

- [x] 3.1 Nút xoá ảnh trên cảm ứng; tab dưới chỉ sáng 1 mục
- [x] 3.2 Thuật ngữ `vi.json`

## 4. Kiểm chứng

- [x] 4.1 tsc + eslint + 161 test + build; 3 hàm thông báo trong migration khớp bản đang chạy, chỉ khác link
- [ ] 4.2 Đăng nhập thử bằng tài khoản Telesales và Sales
