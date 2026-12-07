-- Voucher lead-form quá ngày → tiền xe 300.000 (openspec `lead-voucher-late-300k`).
-- Dùng trong ngày phát mã (customers.voucher_date, giờ UTC+7) → giảm 500.000; sau ngày phát → 300.000, không hết hạn.
-- Vẫn 1 lần / khách (1 thẻ chưa huỷ). create_treatment_card gọi hàm này nên tự áp dụng số tiền mới.
-- Chạy sau 20261202150000_lead_voucher.sql. Chạy lại an toàn.

create or replace function public.check_card_voucher(p_customer_id uuid, p_code text)
returns bigint
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_date date;
begin
  if not public.has_permission('cards.edit') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select voucher_date into v_date from public.customers
  where id = p_customer_id and voucher_code = v_code and deleted_at is null;
  if not found then
    raise exception 'voucher_invalid' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.treatment_cards where voucher_code = v_code and cancelled_at is null) then
    raise exception 'voucher_used' using errcode = 'P0001';
  end if;
  -- Khớp lib/cards.ts voucherAmount(): trong ngày phát 500k, quá ngày 300k (tiền xe).
  if v_date is null or v_date >= (now() at time zone 'Asia/Ho_Chi_Minh')::date then
    return 500000;
  end if;
  return 300000;
end;
$$;
revoke execute on function public.check_card_voucher(uuid, text) from public, anon;
grant execute on function public.check_card_voucher(uuid, text) to authenticated;
