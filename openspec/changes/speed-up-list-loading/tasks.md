## 1. Hạ tầng

- [x] 1.1 `vercel.json` `regions: ["syd1"]`
- [x] 1.2 Migration `20261211180000_list_speedup.sql`: partial index (lịch hẹn / khách / thẻ không-sheet) + index `clinic_appointments.sales_id` + hàm `search_sheet_customers` — **người dùng chạy tay trên SQL Editor**

## 2. Không gửi khách sheet cũ khi không cần

- [x] 2.1 `/customers`: lọc `sheet_ref is null` ở server khi tắt sheet; tải khách sheet 1 lần khi gõ tìm
- [x] 2.2 `/appointments`, `/customers/bookings`: chỉ tải khách được lịch hẹn tham chiếu (khi tắt sheet)
- [x] 2.3 CreateAppointmentDrawer: tự tải danh sách chọn khách khi mở (cache phiên, xoá sau khi tạo)

## 3. Kiểm chứng

- [x] 3.1 tsc + eslint + test
- [ ] 3.2 Sau deploy: `x-vercel-id` có `syd1`, đo lại TTFB
