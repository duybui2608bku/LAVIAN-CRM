-- Cập nhật bảng giá dịch vụ theo PDF "gianoibo" (19/12/2026). Chỉ đổi dữ liệu bảng services, không đổi cấu trúc.
-- Copy toàn bộ vào Supabase SQL Editor và chạy. Chạy lại an toàn. Không cần deploy app.
-- Chạy SAU 20261121120000_service_catalog_v2.sql và 20261122150000_card_controls_commission.sql.
--
-- Sales chốt 19/12/2026: CRM lưu Harga Normal, làm tròn lên (2.999K → 3.000K). Các dịch vụ không có ở đây đã đúng giá.
-- Thẻ đã bán giữ nguyên giá (giá nằm ở treatment_card_items.price).

begin;
set local lock_timeout = '5s';

-- 1. Đổi giá. Chỉ đổi khi còn đúng giá cũ → chạy lại không đè giá admin sửa tay sau này.
update public.services s
set price = v.new_price
from (values
  ('alis',  'Shading',                       4000000,  3000000),
  ('alis',  'Micro Hairstroke',             11000000, 12000000),
  ('alis',  'Hairstroke 9D + Shading',      13000000, 15000000),
  ('alis',  'VIP Sulam Alis (best seller)', 22000000, 23000000),
  ('bibir', 'Collagen Lip',                  5000000,  6000000)
) as v(group_id, name, old_price, new_price)
where s.group_id = v.group_id and s.name = v.name and s.price = v.old_price;

-- 2. Hairstroke 6D tách thành Classic và Mix.
insert into public.services (group_id, name, price, sort_order) values
  ('alis', 'Hairstroke 6D Classic', 4000000, 30),
  ('alis', 'Hairstroke 6D Mix',     7000000, 35)
on conflict (group_id, name) do nothing;

-- Ngừng bán "Hairstroke 6D" cũ: thẻ và tour cũ vẫn giữ tên này, chỉ không chọn được khi bán mới.
update public.services set is_active = false
where group_id = 'alis' and name = 'Hairstroke 6D' and is_active;

commit;

-- Kiểm tra:
--   select name, price, is_active from public.services where group_id in ('alis', 'bibir', 'eyeliner') order by group_id, sort_order;
