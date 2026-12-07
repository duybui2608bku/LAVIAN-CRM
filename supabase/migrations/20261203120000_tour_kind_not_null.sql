-- Loại tour (service_detail) chọn 1 lần khi Tạo tour từ thẻ / lộ trình tự sinh — không sửa ở drawer tour nữa.
-- Bắt buộc có Loại: NOT NULL + check bỏ nhánh null. Chạy sau 20261106120000_tours.sql. Chạy lại an toàn.
-- Dữ liệu hiện tại (2026-12-03): 0 tour thiếu Loại. Nếu báo lỗi NOT NULL → có tour thiếu Loại, kiểm tra:
--   select id, tour_date, card_item_id from tours where service_detail is null;

alter table public.tours drop constraint if exists tours_service_detail_check;
alter table public.tours add constraint tours_service_detail_check check (
  (service_detail in ('new', 'debt') and service_session is null)
  or (service_detail in ('laser', 'plasma', 'retouch') and service_session between 1 and 20)
);
alter table public.tours alter column service_detail set not null;
