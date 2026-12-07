-- Mục đích: thêm 3 bộ phận Master Leader, Sales Leader, Chăm sóc khách hàng (openspec add-leader-care-departments).
-- Thứ tự: chạy file này TRƯỚC 20261204100100_department_leaders_care_permissions.sql
-- (Postgres không cho dùng giá trị enum mới trong cùng transaction vừa thêm nó). Chạy lại an toàn.

alter type public.user_department add value if not exists 'technician_leader';
alter type public.user_department add value if not exists 'sales_leader';
alter type public.user_department add value if not exists 'customer_care';
