## 1. DB + lib

- [ ] 1.1 Migration: `no_show` trong check `visit_status`; `sync_appointment_checked_in` và log giữ nguyên hành vi
- [ ] 1.2 `VISIT_STATUSES`, màu, `isOverdueVisit` (hàm thuần + test), luật "chỉ khi đã qua giờ" trong `validateVisitStatus`
- [ ] 1.3 `lib/kpi.ts`: test `no_show` không vào Đến, không vào Huỷ
- [ ] 1.4 `syncRoadmap` với `seed`: bước đầu mỗi vùng = hôm nay → `planned = false` (+ test phần thuần)
- [ ] 1.5 Meta: `event_time` = giờ hẹn, bỏ qua lịch > 7 ngày

## 2. Lịch hẹn

- [ ] 2.1 Thẻ số + bộ lọc quá giờ ở `/appointments`, `/customers/bookings`
- [ ] 2.2 Chọn "Không đến" ở drawer và cột Xác nhận lịch

## 3. Tour

- [ ] 3.1 Admin: 3 thẻ số + lọc; action `assignTours`, `confirmTours` (mảng id, admin)
- [ ] 3.2 Chọn nhiều dòng (máy tính) + hộp xác nhận có tổng công, số tour thiếu ảnh
- [ ] 3.3 Master: tour quá ngày lên đầu, nhãn đỏ
- [ ] 3.4 Excel + phiếu: dòng tour bị bỏ, tách công đã / chưa xác nhận

## 4. Dọn tồn + kiểm chứng

- [ ] 4.1 i18n vi / en / id; tsc + eslint + test
- [ ] 4.2 Xuất danh sách lịch và tour tồn cho Sales, Telesales, admin dọn
- [ ] 4.3 Sau 1 tuần: đếm lại lịch quá giờ và tour chưa có Master (mục tiêu < 10)
