Mỗi nhóm là một PR riêng, trộn lần lượt.

## 1. Xoá mã chết

- [x] 1.1 Nhắc hẹn: 8 file, nhánh rẽ ở `customers-view.tsx`, `customers-manager.tsx`, `app-shell.tsx`, key i18n; giữ `reminderState`
- [x] 1.2 5 hàm không ai gọi; chế độ `stages` / `title` / `rank` của `CustomersManager`
- [x] 1.3 Gỡ `zustand`, `date-fns`; 5 SVG mẫu trong `public/`
- [x] 1.4 `next build` + test

## 2. Lỗi bị nuốt

- [x] 2.1 Kiểm `error` ở `lib/auth.ts`, `proxy.ts`, các trang Dịch vụ, Người dùng, Khách hàng, Khách tiềm năng, Lịch hẹn
- [x] 2.2 Lệnh ghi cần biết có ghi được không thì thêm `.select()` và kiểm số dòng (`createCardTours`)
- [x] 2.3 Lead-form: khách lỗi → gỡ lịch vừa tạo; Meta gửi sau cùng

## 3. Gọn cấu trúc

- [x] 3.1 Tách `CreateAppointmentDrawer` và `CustomerDialog` ra file riêng, hết import chéo — kèm `customer-cells`, `status-tags`, `use-pick-customers`
- [x] 3.2 `requireActive` về `lib/auth.ts`
- [x] 3.3 Danh sách khách: chỉ lấy `thread->>link`; đo lại dung lượng trước / sau — phần hội thoại + ảnh của 705 khách CRM: 228 kB → 63 kB
- [x] 3.4 `/tour`: khách qua `fetchByIds`, ô chọn khách dùng `loadPickCustomers` — khách hiện tại lấy từ tour, không cần `fetchByIds`; bớt khoảng 463 kB mỗi lần mở với người không phải Master

## 4. DB

- [x] 4.1 Đếm SĐT trùng theo chữ số; gộp hoặc sửa tay trước, rồi mới tạo unique index theo chữ số — 0 cặp trùng; migration `20261214100000_phone_digits_validate.sql` đã chạy trên DB thật 14/12
- [x] 4.2 `VALIDATE CONSTRAINT` cho 2 ràng buộc `NOT VALID`; liệt kê dòng vi phạm trước — 0 dòng vi phạm; cùng migration trên, đã chạy 14/12
- [x] 4.3 Ghi danh sách cột / bảng không dùng vào memory bank (`appointment_performers`, `appointment_photos`, `customers.rating`, …), chưa xoá — thêm `customer_reminders`
