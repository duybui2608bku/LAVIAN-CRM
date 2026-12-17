## 1. Database

- [x] 1.1 `20261204100000_department_leaders_care_enum.sql`: thêm `technician_leader`, `sales_leader`, `customer_care` vào enum `user_department`
- [x] 1.2 `20261204100100_department_leaders_care_permissions.sql`: seed quyền 3 bộ phận, sửa `notify_appointment_change`, policy upsell, `can_access_ba_photos`
- [x] 1.3 Chạy 2 file trên Supabase, kiểm tra `department_permissions`

## 2. Code

- [x] 2.1 `types/user.ts`: DEPARTMENTS + `SALES_DEPARTMENTS` / `TECHNICIAN_DEPARTMENTS`
- [x] 2.2 Thay kiểm tra "là Sales / là Master" bằng họ bộ phận (validate người gán, staffOptions, bộ lọc Master, Show-up, 360°)
- [x] 2.3 Giữ "chỉ của mình" cho `technician` (tour, upsell VND, 360° lịch của mình)
- [x] 2.4 Nhãn vi/en + icon ở trang Phân quyền

## 3. Kiểm tra

- [x] 3.1 `tsc` + test `lib/*.test.ts`
