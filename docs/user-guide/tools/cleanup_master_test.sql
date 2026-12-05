-- Dọn dữ liệu TEST quay video Master (khách Putri Demo / Sari Demo, id bắt đầu dddd0001)
-- Chạy trong Supabase SQL Editor. Nếu muốn GIỮ nhật ký kiểm toán, bỏ dòng "delete from card_audit".
begin;
create temp table _c on commit drop as select id from treatment_cards where customer_id::text like 'dddd0001%';
create temp table _i on commit drop as select id from treatment_card_items where card_id in (select id from _c);
create temp table _t on commit drop as select id from tours where customer_id::text like 'dddd0001%';
create temp table _all on commit drop as
  select id from _c union select id from _i union select id from _t
  union select id from customers where id::text like 'dddd0001%';
delete from tours where id in (select id from _t);
delete from treatment_card_items where id in (select id from _i);
delete from treatment_cards where id in (select id from _c);
delete from customers where id::text like 'dddd0001%';           -- ảnh chân dung xoá theo cascade
delete from notifications where exists (select 1 from _all a where notifications.ref like '%' || a.id::text || '%');
delete from card_audit where card_id in (select id from _c) or row_id in (select id from _all);
commit;
