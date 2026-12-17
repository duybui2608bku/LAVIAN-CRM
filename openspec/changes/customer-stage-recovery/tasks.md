## 1. DB

- [ ] 1.1 Hàm tính giai đoạn + trigger trên `customers`; `sync_customer_show_up`, bán thẻ, huỷ thẻ dùng chung hàm
- [ ] 1.2 RPC `reassign_customers(from, to)` (admin); RPC khách lỡ lịch theo `customers.view`
- [ ] 1.3 Thử trong transaction rollback mọi kịch bản ở spec

## 2. Server + lib

- [ ] 2.1 `updateCustomer` nhận phần thay đổi; lead-form không gửi giai đoạn thấp hơn
- [ ] 2.2 Người phụ trách không hoạt động → coi như trống (`createAppointment`, `submitLead`)
- [ ] 2.3 `setUserStatus` kèm người nhận; cọc > 0 khi "Đã đặt cọc" (client + server)
- [ ] 2.4 Action `logCall(id, days, note)`

## 3. UI

- [ ] 3.1 Tab Lỡ lịch + lọc ngày; mặc định khách của tôi (Telesales); nút Đã gọi
- [ ] 3.2 Ô cọc: nhãn tổng, đã trừ, còn lại; giờ nhắc mặc định 10:00 ngày mai
- [ ] 3.3 Hộp giao khách khi khoá tài khoản; i18n vi / en / id

## 4. Dọn dữ liệu + kiểm chứng

- [ ] 4.1 Xuất danh sách lệch cho sếp duyệt → chạy script 1 lần
- [ ] 4.2 tsc + eslint + test; thử bằng tài khoản Telesales, Leader
