-- Khách có Status lệch với lịch hẹn / tiền cọc / thẻ (openspec/changes/auto-customer-status).
-- Phần 1 CHỈ SELECT. Chạy SAU migration 20261216140000. Dữ liệu sheet cũ: khách chỉ có thẻ / lịch sheet không bị liệt kê.
-- Số dòng ngày 16/12/2026: A = 3, B = 24, C = 9, D = 33, E = 1.
with c as (
  select c.id, c.full_name, c.phone, c.stage, c.deposit_amount, p.user_name as telesales,
    public.customer_auto_stage(c.id, c.stage, c.deposit_amount) as dung,
    public.customer_auto_stage(c.id, 'consulting', c.deposit_amount) as theo_du_lieu,
    exists (select 1 from public.treatment_cards k where k.customer_id = c.id and k.cancelled_at is null) as co_the,
    exists (select 1 from public.clinic_appointments a where a.customer_id = c.id and a.checked_in and a.deleted_at is null) as da_den
  from public.customers c left join public.profiles p on p.id = c.staff_id
  where c.deleted_at is null and c.sheet_ref is null
)
select 'A. Status thấp hơn dữ liệu' as nhom, id, full_name, phone, telesales, stage as dang_la, dung as se_thanh from c where dung <> stage
union all
select 'B. Đã mua nhưng không có thẻ', id, full_name, phone, telesales, stage, theo_du_lieu from c where stage = 'purchase' and not co_the
union all
select 'C. Đã đến nhưng không có lịch đã đến', id, full_name, phone, telesales, stage, theo_du_lieu from c where stage = 'show_up' and not da_den and not co_the
union all
select 'D. Đã đặt cọc, thiếu số tiền (Telesales nhập)', id, full_name, phone, telesales, stage, null from c
where stage = 'deposited' and coalesce(deposit_amount, 0) = 0
union all
select 'E. Lịch ' || to_char(a.scheduled_at at time zone 'Asia/Ho_Chi_Minh', 'DD/MM HH24:MI') || ' chưa đến dù bán thẻ cùng ngày',
  a.id, c.full_name, c.phone, c.telesales, a.visit_status, 'arrived'
from public.clinic_appointments a join c on c.id = a.customer_id
where a.deleted_at is null and a.sheet_ref is null and a.visit_status in ('waiting', 'rescheduled')
  and exists (select 1 from public.treatment_cards k where k.customer_id = a.customer_id and k.cancelled_at is null and k.sheet_ref is null
    and (k.created_at at time zone 'Asia/Ho_Chi_Minh')::date = (a.scheduled_at at time zone 'Asia/Ho_Chi_Minh')::date)
  and not exists (select 1 from public.clinic_appointments b where b.customer_id = a.customer_id and b.checked_in and b.deleted_at is null
    and (b.scheduled_at at time zone 'Asia/Ho_Chi_Minh')::date = (a.scheduled_at at time zone 'Asia/Ho_Chi_Minh')::date)
order by 1, 3;

-- Phần 2: sửa, CHỈ chạy sau khi duyệt danh sách trên. Bỏ dấu "--" ở câu cần chạy.
-- A (an toàn, chỉ nâng lên đúng mức):
-- update public.customers c set stage = public.customer_auto_stage(c.id, c.stage, c.deposit_amount)
-- where c.deleted_at is null and c.sheet_ref is null and c.stage <> public.customer_auto_stage(c.id, c.stage, c.deposit_amount);
-- B, C: dán id đã duyệt. Trigger tự nâng từ Đang tư vấn lên đúng mức ở cột "se_thanh".
-- update public.customers set stage = 'consulting' where id in ('…');
-- E: dán id lịch đã duyệt.
-- update public.clinic_appointments set visit_status = 'arrived' where id in ('…');
