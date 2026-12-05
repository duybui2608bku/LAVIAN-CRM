-- Dọn dữ liệu TEST quay video Customer Care (khách Putri / Sari / Dewi / Rina / Maya Demo, id bắt đầu ddddcc01)
-- Chạy trong Supabase SQL Editor. 2 user test (demo.cskh@example.com, demo.master@example.com) xoá riêng
-- bằng Supabase Auth Admin (Dashboard → Authentication → Users) sau khi chạy file này.
begin;
create temp table _c on commit drop as select id from treatment_cards where customer_id::text like 'ddddcc01%';
create temp table _i on commit drop as select id from treatment_card_items where card_id in (select id from _c);
create temp table _t on commit drop as select id from tours where customer_id::text like 'ddddcc01%';
create temp table _a on commit drop as select id from clinic_appointments where customer_id::text like 'ddddcc01%';
create temp table _all on commit drop as
  select id from _c union select id from _i union select id from _t union select id from _a
  union select id from customers where id::text like 'ddddcc01%';
delete from care_checkins where customer_id::text like 'ddddcc01%';
delete from tours where id in (select id from _t);
delete from treatment_card_items where id in (select id from _i);
delete from treatment_cards where id in (select id from _c);
delete from clinic_appointments where id in (select id from _a);
delete from customers where id::text like 'ddddcc01%';
delete from notifications where exists (select 1 from _all a where notifications.ref like '%' || a.id::text || '%');
delete from card_audit where card_id in (select id from _c) or row_id in (select id from _all);
commit;
