# Tasks: sales-voucher-monthly-quota

## 1. Database
- [x] 1.1 `issue_sales_voucher`: đếm voucher `sales` của người tạo trong tháng, ≥ 30 → `voucher_quota`; advisory lock theo người tạo

## 2. App
- [x] 2.1 Map `voucher_quota` → câu i18n (vi/en/id)

## 3. Kiểm chứng
- [x] 3.1 tsc + eslint
- [x] 3.2 Chạy migration trên Supabase (qua MCP, 2026-12-09)
