-- Kiểm tiền và tính toàn vẹn. CHỈ SELECT, dán vào Supabase SQL Editor lúc nào cũng được.
-- Kỳ vọng: cột "so_dong" = 0 ở mọi dòng. Khác 0 → xem "vi_du" (mã thẻ / id).
-- Chạy trước và sau mỗi migration đụng tới thẻ, tour, cọc, và trước khi chốt hoa hồng.
with card as (
  select c.*,
    (select coalesce(sum(i.price), 0) from public.treatment_card_items i where i.card_id = c.id) as total,
    (select coalesce(sum(p.amount), 0) from public.treatment_card_payments p where p.card_id = c.id) as paid
  from public.treatment_cards c
),
live as (select * from card where cancelled_at is null),
bad(ten, ma) as (
  select '1. Thẻ CRM thu vượt giá trị', code from live
  where sheet_ref is null and refunded_at is null and paid + deposit_used + coalesce(voucher_amount, 0) > total
  union all
  select '2. Cọc đã dùng nhiều hơn cọc của khách', k.id::text from public.customers k
  join live c on c.customer_id = k.id
  group by k.id having sum(c.deposit_used) > coalesce(max(k.deposit_amount), 0)
  union all
  select '3. Khoản thu bằng 0 hoặc âm', c.code from public.treatment_card_payments p join card c on c.id = p.card_id
  where p.amount <= 0
  union all
  select '4. Thẻ CRM đã huỷ nhưng còn tiền thu', code from card where cancelled_at is not null and sheet_ref is null and paid > 0
  union all
  select '5. Tiền hoàn lớn hơn tiền đã thu', code from card where coalesce(refund_amount, 0) > paid + deposit_used
  union all
  select '6. Tour làm nhiều hơn số lần đã mua', c.code
  from public.treatment_card_items i join live c on c.id = i.card_id
  join public.tours t on t.card_item_id = i.id and t.deleted_at is null and not t.planned
  group by c.code, i.id, i.sessions having count(*) > i.sessions
  union all
  select '7. Tour còn gắn thẻ đã huỷ', c.code from public.tours t
  join public.treatment_card_items i on i.id = t.card_item_id join card c on c.id = i.card_id
  where t.deleted_at is null and c.cancelled_at is not null
  union all
  select '8. Một mã voucher dùng ở nhiều thẻ', voucher_code from live where voucher_code is not null
  group by voucher_code having count(*) > 1
  union all
  select '9. Thẻ CRM nghi nhập trùng thẻ sheet', a.code || ' / ' || b.code
  from live a join live b on b.customer_id = a.customer_id and b.sheet_ref is not null
  where a.sheet_ref is null and a.total = b.total and abs(a.created_at::date - b.created_at::date) <= 25
  union all
  -- Cần migration 20270102150000_customer_deposits.
  select '10. Sổ cọc lệch với tiền cọc của khách', k.id::text from public.customers k
  where coalesce(k.deposit_amount, 0) <> (select coalesce(sum(d.amount), 0) from public.customer_deposits d where d.customer_id = k.id)
)
select n.ten as kiem_tra, count(b.ma) as so_dong, string_agg(b.ma, ', ' order by b.ma) as vi_du
from (values
  ('1. Thẻ CRM thu vượt giá trị'), ('2. Cọc đã dùng nhiều hơn cọc của khách'), ('3. Khoản thu bằng 0 hoặc âm'),
  ('4. Thẻ CRM đã huỷ nhưng còn tiền thu'), ('5. Tiền hoàn lớn hơn tiền đã thu'), ('6. Tour làm nhiều hơn số lần đã mua'),
  ('7. Tour còn gắn thẻ đã huỷ'), ('8. Một mã voucher dùng ở nhiều thẻ'), ('9. Thẻ CRM nghi nhập trùng thẻ sheet'),
  ('10. Sổ cọc lệch với tiền cọc của khách')
) n(ten) left join bad b using (ten)
group by n.ten order by n.ten;
