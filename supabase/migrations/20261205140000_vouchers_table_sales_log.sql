-- Voucher: bảng riêng + Sales tạo voucher + log admin (openspec `voucher-sales-log-leadform-auth`).
-- - Bảng `vouchers` (mã, khách, loại telesales/sales, ngày phát, người tạo) thay cột customers.voucher_code/voucher_date
--   (backfill mã cũ; cột cũ giữ lại nhưng code không đọc / ghi nữa).
-- - Giá trị như cũ cho cả 2 loại: dùng trong ngày phát 500.000, sau đó 300.000 (tiền xe).
-- - 1 voucher / thẻ (thẻ chỉ có 1 cột voucher) + 1 lần / khách: khách đã có thẻ chưa huỷ dùng voucher → voucher_used.
-- - RPC issue_sales_voucher: Sales (cards.edit) tạo mã 500.000 ngay lúc bán thẻ.
-- - View voucher_log (security invoker) cho trang /vouchers — chỉ admin đọc được (RLS bảng vouchers).
-- Chạy sau 20261205100000_voucher_late_300k.sql. Chạy lại an toàn.
-- Mẹo deploy: chạy file này TRƯỚC khi deploy code; sau deploy chạy lại mục 2 (backfill) để gom mã tạo trong lúc chờ.

-- 1) Bảng --------------------------------------------------------------------------------------------
create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  customer_id uuid not null references public.customers(id) on delete cascade,
  kind text not null check (kind in ('telesales', 'sales')),
  issued_on date not null default ((now() at time zone 'Asia/Ho_Chi_Minh')::date),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists vouchers_customer_idx on public.vouchers (customer_id);
create index if not exists vouchers_created_at_idx on public.vouchers (created_at);
-- Telesales: 1 mã / khách (bấm 2 lần không ra 2 mã).
create unique index if not exists vouchers_telesales_customer_uidx on public.vouchers (customer_id) where kind = 'telesales';

alter table public.vouchers enable row level security;
-- Chỉ admin đọc trực tiếp. Ghi: lead-form (server, admin client) + RPC security definer bên dưới.
drop policy if exists vouchers_admin_read on public.vouchers;
create policy vouchers_admin_read on public.vouchers for select to authenticated using (public.is_admin());
revoke all on public.vouchers from anon;
revoke insert, update, delete on public.vouchers from authenticated;
grant select on public.vouchers to authenticated;

-- 2) Backfill mã cũ trên customers (người tạo không còn biết → null) ---------------------------------
insert into public.vouchers (code, customer_id, kind, issued_on, created_at)
select c.voucher_code, c.id, 'telesales', c.voucher_date, (c.voucher_date::timestamp at time zone 'Asia/Ho_Chi_Minh')
from public.customers c
where c.voucher_code is not null and c.voucher_date is not null
on conflict do nothing;

-- 3) Kiểm tra voucher: đúng khách, khách chưa dùng voucher nào cho thẻ chưa huỷ → 500k trong ngày phát, sau đó 300k.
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
  select v.issued_on into v_date
  from public.vouchers v join public.customers c on c.id = v.customer_id
  where v.customer_id = p_customer_id and v.code = v_code and c.deleted_at is null;
  if not found then
    raise exception 'voucher_invalid' using errcode = 'P0001';
  end if;
  -- 1 lần / khách: mã này đã dùng, hoặc khách đã dùng 1 voucher khác cho thẻ chưa huỷ.
  if exists (
    select 1 from public.treatment_cards
    where cancelled_at is null and voucher_code is not null
      and (voucher_code = v_code or customer_id = p_customer_id)
  ) then
    raise exception 'voucher_used' using errcode = 'P0001';
  end if;
  -- Khớp lib/cards.ts voucherAmount().
  if v_date >= (now() at time zone 'Asia/Ho_Chi_Minh')::date then
    return 500000;
  end if;
  return 300000;
end;
$$;
revoke execute on function public.check_card_voucher(uuid, text) from public, anon;
grant execute on function public.check_card_voucher(uuid, text) to authenticated;

-- 4) Sales tạo voucher lúc bán thẻ: có mã phát hôm nay (chưa dùng) → trả lại mã đó; chưa có → sinh mã loại 'sales'.
create or replace function public.issue_sales_voucher(p_customer_id uuid)
returns public.vouchers
language plpgsql
security definer
set search_path to ''
as $$
declare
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

-- 5) Log cho admin: mỗi voucher 1 dòng + thẻ đã dùng (ưu tiên thẻ chưa huỷ, không có thì thẻ huỷ gần nhất).
create or replace view public.voucher_log with (security_invoker = true) as
select
  v.id, v.code, v.kind, v.issued_on, v.created_at, v.created_by, v.customer_id,
  c.full_name as customer_name, c.phone as customer_phone,
  k.id as card_id, k.code as card_code, k.created_at as used_at, k.created_by as used_by,
  k.voucher_amount, k.cancelled_at as card_cancelled_at
from public.vouchers v
left join public.customers c on c.id = v.customer_id
left join lateral (
  select t.id, t.code, t.created_at, t.created_by, t.voucher_amount, t.cancelled_at
  from public.treatment_cards t
  where t.voucher_code = v.code
  order by (t.cancelled_at is null) desc, t.created_at desc
  limit 1
) k on true;
revoke all on public.voucher_log from anon;
grant select on public.voucher_log to authenticated;
