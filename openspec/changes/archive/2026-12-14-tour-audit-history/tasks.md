## 1. DB

- [x] 1.1 Migration `20261130120000_tour_audit_history.sql` (trigger thêm cột + policy đọc theo quyền tour) — thử trong transaction rollback 30/11 OK, đã apply qua MCP 30/11

## 2. Code

- [x] 2.1 `getTourHistory` + `auditEntries` thêm chốt lịch / ảnh / khách / dịch vụ
- [x] 2.2 Component `AuditHistory` dùng chung; gắn vào drawer tour (cả tour dự kiến)
- [x] 2.3 i18n vi / en

## 3. Kiểm tra

- [x] 3.1 tsc + eslint
- [x] 3.2 Chạy migration, xem drawer tour trên trình duyệt (đóng 14/12/2026: đã chạy thật từ 30/11, không có biên bản xem riêng)
