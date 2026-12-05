-- Mục đích: CSKH không vào menu Khách hàng (Quản lý khách, booking, Báo cáo SMAX) → bỏ customers.view/edit
--           khỏi quyền bộ phận customer_care. Trang Chăm sóc KH vẫn chạy: đọc khách qua RPC journey_due_source
--           (care.view), ghi chú CSKH / Customer 360 qua appointments.edit (RLS customers_read/update).
-- Thứ tự: SAU 20261204100100_department_leaders_care_permissions.sql. Chạy lại an toàn.

update public.department_permissions
  set permissions = array(select p from unnest(permissions) p
                          where p not in ('customers.view', 'customers.edit') order by 1)
  where department = 'customer_care'
    and permissions && array['customers.view', 'customers.edit'];

-- Kiểm tra (không còn customers.*):
--   select permissions from public.department_permissions where department = 'customer_care';
