-- Thêm ảnh hoá đơn / chuyển khoản vào khoản thu ĐÃ LƯU (openspec/changes/payment-add-photos).
-- Không phụ thuộc file khác. Chạy lại an toàn. Không đổi dữ liệu có sẵn. Chạy TRƯỚC khi đưa code lên.
--
-- add_card_payment_images(p_payment_id, p_images): chỉ NỐI THÊM ảnh. Bảng vẫn không có quyền UPDATE cho người dùng
-- → không ai sửa được số tiền, giờ thu, cách thu hay gỡ ảnh cũ. Thẻ sheet: trigger sheet_card_readonly chặn.
-- Nhật ký: trigger treatment_card_payments_audit tự ghi.

create or replace function public.add_card_payment_images(p_payment_id uuid, p_images text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_locked boolean;
begin
  if not public.has_permission('cards.edit') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select c.cancelled_at is not null or c.refunded_at is not null into v_locked
  from public.treatment_card_payments p
  join public.treatment_cards c on c.id = p.card_id
  where p.id = p_payment_id;
  if not found then
    raise exception 'payment_not_found' using errcode = 'P0002';
  end if;
  if v_locked then
    raise exception 'card_cancelled' using errcode = 'P0001';
  end if;

  -- Nối ngay trong 1 câu UPDATE: 2 người thêm cùng lúc không mất ảnh của nhau. Tối đa 30 ảnh: constraint images_max.
  update public.treatment_card_payments set images = images || p_images where id = p_payment_id;
end;
$$;

revoke execute on function public.add_card_payment_images(uuid, text[]) from public, anon;
grant execute on function public.add_card_payment_images(uuid, text[]) to authenticated;
