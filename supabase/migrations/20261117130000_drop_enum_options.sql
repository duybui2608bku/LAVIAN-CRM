-- Migration: Drop danh mục enum_options + cột customers.lost_reason — LAVIAN-CRM (OpenSpec: drop-enum-options)
--
-- Mục đích:
--   - Trang quản trị /enums đã gỡ (2026-11-17); stage/source/rating là hằng số trong code
--     (lib/customer-options.ts). Bảng public.enum_options chỉ còn 7 dòng kind 'lost_reason',
--     không file nào trong app/ lib/ components/ types/ đọc/ghi, không FK/view/function phụ thuộc.
--   - Cột customers.lost_reason: không UI/code nào dùng, 0/145 dòng có dữ liệu (khảo sát 2026-11-17).
--
-- Thứ tự: chạy SAU 20261112130000_db_cleanup.sql. Code hiện tại không đụng 2 đối tượng này → chạy lúc nào cũng được.
-- Chạy lại an toàn (if exists). Không CASCADE: còn đối tượng lạ phụ thuộc thì báo lỗi + rollback.

begin;

drop table if exists public.enum_options; -- policy, index, trigger set_updated_at mất theo bảng

alter table public.customers drop column if exists lost_reason;

commit;
