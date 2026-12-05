-- Mục đích: CSKH không thấy menu Dịch vụ (trang quản trị danh mục dịch vụ) → bỏ services.view khỏi quyền
--           bộ phận customer_care. Bảng services vẫn đọc được với mọi user đăng nhập (RLS services_select),
--           nên tên dịch vụ trong Chăm sóc KH / Customer 360 không bị ảnh hưởng.
-- Thứ tự: SAU 20261205090000_customer_care_no_customers_menu.sql. Chạy lại an toàn.

update public.department_permissions
  set permissions = array(select p from unnest(permissions) p where p <> 'services.view' order by 1)
  where department = 'customer_care'
    and 'services.view' = any(permissions);

-- Kiểm tra (còn appointments.edit, care.edit, care.view):
--   select permissions from public.department_permissions where department = 'customer_care';
