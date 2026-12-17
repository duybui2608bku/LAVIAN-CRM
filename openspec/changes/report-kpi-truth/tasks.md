## 1. Định nghĩa chỉ số

- [x] 1.1 Phễu mới + tỉ lệ chốt trong `lib/reports.ts`, `lib/kpi.ts` (+ test)
- [x] 1.2 `/customers` bỏ cộng `sheetDays` ngoài nguồn Sheet; nhãn chỉ số thống nhất — làm theo phương án khuyên dùng (thẻ Data chỉ đếm khách CRM khi ẩn sheet cũ), chờ sếp xác nhận
- [x] 1.3 Quy đổi tiền quảng cáo bằng hằng số ở `lib/currency.ts` (+ test) — đã tra 12/12: GOMI 01 và RASA đều là VND

## 2. Nguồn ngoài

- [x] 2.1 `AbortSignal.timeout` ở mọi `fetch` ra ngoài; `allSettled` trong `fetchPotential`; giới hạn 92 ngày
- [x] 2.2 Hạn token (server) + cảnh báo cho admin

## 3. Meta

- [x] 3.1 Migration `meta_events` + RLS; `sendMetaEvent` ghi trạng thái, chặn trùng (+ test) — `20261212170000_meta_events.sql`, đã chạy trên DB thật 12/12
- [x] 3.2 Lead cho khách tạo tay ở `createCustomer`, `createAppointment`
- [x] 3.3 Khối "Sự kiện Meta lỗi" + gửi lại (admin)

## 4. UI

- [x] 4.1 `/reports`: phễu, thẻ Đặt cọc, thông báo dữ liệu bị ẩn
- [x] 4.2 `/reports/telesales`: nút Nguồn
- [x] 4.3 `/users`: đánh dấu Telesales chưa ghép SMAX; i18n vi / en / id

## 5. Kiểm chứng

- [ ] 5.1 tsc + eslint + test; so số tháng 11–12 giữa các trang với truy vấn trực tiếp — tsc, eslint, test, build đạt; đã có số tháng 11–12 từ truy vấn trực tiếp, còn so với màn hình thật
- [ ] 5.2 Thử token Facebook sai trên máy phát triển: phễu vẫn hiện — chưa thử; lỗi Facebook được bắt riêng trong `fetchPotential`
