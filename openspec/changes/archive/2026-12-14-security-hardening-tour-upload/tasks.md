## 1. DB

- [x] 1.1 Migration `20261130100000_tour_staff_guard_upload.sql`: trigger `tours_staff_guard` + revoke cột hoàn `treatment_card_items`
- [x] 1.2 `tour/actions.ts`: map lỗi `tour_master_locked` → câu `tour.forbidden`

## 2. Upload

- [x] 2.1 `lib/image-type.ts` (magic bytes) + test
- [x] 2.2 `lib/upload-token.ts` (HMAC ký / kiểm, hạn 24h) + test
- [x] 2.3 `/api/upload`: đăng nhập active hoặc token; kiểm magic bytes
- [x] 2.4 Lead-form page cấp token → `LeadForm` → `ImageUpload uploadToken`

## 3. Auth

- [x] 3.1 `requireAdmin` kiểm `status = 'active'`

## 4. Kiểm tra

- [x] 4.1 tsc + eslint + `node --test`
- [x] 4.2 Chạy migration trên DB và thử REST cướp tour (30/11: thử 12 ca trong transaction rollback rồi apply qua MCP)
- [x] 4.3 Xem trên trình duyệt: upload ở lead-form + trong app (đóng 14/12/2026: đã chạy thật từ 30/11, không có biên bản xem riêng)
