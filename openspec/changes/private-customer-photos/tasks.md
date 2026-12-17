## 1. Kho + route

- [x] 1.1 (`20261212120000_customer_files_bucket.sql`, đã chạy 12/12/2026 trên DB thật) Migration: bucket `customer-files` riêng tư, 10 MB, chỉ ảnh, không policy cho `authenticated`
- [x] 1.2 `/api/upload` nhận `kind`: `tour` / `deposit` / `payment` → bucket, còn lại → CDN
- [x] 1.3 `GET /api/files/[...path]`: kiểm quyền theo loại, 302 tới signed URL (+ test hàm quyết định quyền)

## 2. Chỗ dùng

- [x] 2.1 `uploadImage(file, { kind, token })`; `PhotoField`, ô ảnh cọc (form khách, lead-form), ảnh thanh toán
- [x] 2.2 Schema server nhận đường dẫn mới; lead-form ký sẵn ảnh cũ

## 3. Chuyển ảnh cũ

- [x] 3.1 Script `scripts/migrate-customer-photos.mjs`: từng ảnh, có xác minh, chạy lại được; chạy xem trước thấy đúng 128 ảnh
- [x] 3.2 (12/12: đã chuyển đủ 128/128 ảnh, giống ảnh gốc từng byte) Chạy `--run --limit=3`, mở xem 3 ảnh, rồi `--run` hết; truy vấn không còn `ibytecdn` ở 3 nhóm cột
- [ ] 3.3 Bỏ `OLD_CDN` trong `lib/customer-files.ts`; gửi yêu cầu xoá cho bên CDN (thư + danh sách 131 link đã soạn, chưa gửi)

## 4. Kiểm chứng

- [x] 4.1 tsc + eslint + test + build; chưa đăng nhập: xem ảnh → 404, tải ảnh → 401; tải ảnh mẫu vào kho thật: link công khai, khoá công khai và link hết hạn đều không xem được
- [ ] 4.2 Mở ảnh bằng: chưa đăng nhập, tài khoản khoá, Master, Telesales, Sales, admin; lead-form trong iframe SMAX; điện thoại
- [ ] 4.3 Thêm bucket vào lịch sao lưu của `ops-safety-net`
