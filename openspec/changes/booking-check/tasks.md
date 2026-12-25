## 1. DB

- [x] 1.1 Migration `20261221150000_booking_checks.sql`
- [x] 1.2 Thử trong transaction hoàn tác
- [x] 1.3 Chạy trên DB thật

## 2. Server

- [x] 2.1 `lib/booking-check.ts` (thuần, có test), `lib/booking-check-server.ts`
- [x] 2.2 `fetchMessagesByRef` nhận `before`
- [x] 2.3 Route `/api/booking-check`, action đọc danh sách và kết luận

## 3. Giao diện

- [x] 3.1 Trang, menu, 3 ngôn ngữ

## 3b. Gộp kênh WA và IG (22/12)

- [x] 3b.1 `threadRefsByPhone`, ghép tin, ghi kênh ở bằng chứng
- [x] 3b.2 So ngày khách chốt bằng mã
- [x] 3b.3 Hỏi AI lần 2 trước khi xếp Ảo, đọc được JSON hỏng
- [ ] 3b.4 Sau khi đưa bản mới lên: chạy `20261222110000_booking_checks_recheck.sql`, leader bấm kiểm tra lại

## 3c. Hồ sơ khách 360° (25/12)

- [x] 3c.1 Bấm tên khách ở bảng và ở ngăn chi tiết để mở hồ sơ 360°
- [ ] 3c.2 Bấm thử trên trình duyệt

## 4. Kiểm chứng

- [x] 4.1 Test, typecheck, lint
- [x] 4.2 Chấm 8 hội thoại giả qua API thật (đúng 8/8); chưa thử hội thoại khách thật
- [ ] 4.3 Xem trên trình duyệt sau khi chạy migration
- [ ] 4.4 Thêm `BEEKNOEE_API_KEY` vào Vercel (người dùng)
