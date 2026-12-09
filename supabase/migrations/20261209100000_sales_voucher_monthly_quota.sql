-- Hạn mức voucher Sales: mỗi người tạo tối đa 30 voucher loại 'sales' / tháng (giờ Việt Nam) — chống lạm phát voucher.
-- (openspec `sales-voucher-monthly-quota`)
-- - Trả lại mã đã phát hôm nay cho khách → KHÔNG tính thêm lượt.
-- - Vượt hạn mức → lỗi 'voucher_quota' (app báo "đã tạo đủ 30 voucher tháng này").
-- - Advisory lock theo người tạo: 2 lần bấm song song (2 khách khác nhau) không vượt 30.
-- - Voucher Telesales (lead-form) không bị ảnh hưởng.
-- Chạy sau 20261205140000_vouchers_table_sales_log.sql. Chạy lại an toàn (create or replace).

-- Đếm nhanh theo người tạo + tháng.
create index if not exists vouchers_sales_creator_idx on public.vouchers (created_by, issued_on) where kind = 'sales';

create or replace function public.issue_sales_voucher(p_customer_id uuid)
returns public.vouchers
language plpgsql
security definer
set search_path to ''
as $$
declare
  c_quota constant int := 30; -- khớp messages cards.error.voucherQuota
  v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_chars constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- bỏ 0/O, 1/I/L (khớp lead-form)
  v_code text;
  v_row public.vouchers;
begin
  if not public.has_permission('cards.edit') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  -- Khoá khách: 2 lần bấm song song không ra 2 mã.
  perform 1 from public.customers where id = p_customer_id and deleted_at is null for update;
  if not found then
    raise exception 'customer_not_found' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.treatment_cards
             where customer_id = p_customer_id and voucher_code is not null and cancelled_at is null) then
    raise exception 'voucher_used' using errcode = 'P0001';
  end if;

  select * into v_row from public.vouchers
  where customer_id = p_customer_id and issued_on >= v_today
  order by created_at desc limit 1;
  if found then
    return v_row;
  end if;

  -- Hạn mức tháng theo người tạo (khoá theo người để đếm + ghi không bị chen ngang).
  perform pg_advisory_xact_lock(hashtext('sales_voucher_quota:' || auth.uid()::text));
  if (select count(*) from public.vouchers
      where kind = 'sales' and created_by = auth.uid()
        and issued_on >= date_trunc('month', v_today)::date) >= c_quota then
    raise exception 'voucher_quota' using errcode = 'P0001';
  end if;

  for i in 1..5 loop
    v_code := 'LV';
    for j in 1..6 loop
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    end loop;
    insert into public.vouchers (code, customer_id, kind, issued_on, created_by)
    values (v_code, p_customer_id, 'sales', v_today, auth.uid())
    on conflict (code) do nothing
    returning * into v_row;
    if v_row.id is not null then
      return v_row;
    end if;
  end loop;
  raise exception 'voucher_code_exhausted' using errcode = 'P0001';
end;
$$;
revoke execute on function public.issue_sales_voucher(uuid) from public, anon;
grant execute on function public.issue_sales_voucher(uuid) to authenticated;
