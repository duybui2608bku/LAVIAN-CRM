-- Tăng tốc trang danh sách (openspec: speed-up-list-loading). Chạy được nhiều lần. Không phụ thuộc file khác.
-- 1) Index một phần cho các query danh sách mặc định (ẩn dữ liệu sheet cũ: sheet_ref is null).
-- 2) Index FK clinic_appointments.sales_id (Supabase advisor: unindexed foreign key; báo cáo lọc theo Sales).
-- 3) search_sheet_customers(q): /customers chỉ gửi khách CRM; khi gõ tìm mới hỏi DB khách sheet khớp tên/SĐT
--    (cùng luật với matchesNameOrPhone ở lib/customers.ts). security invoker → RLS customers vẫn áp dụng.

create index if not exists clinic_appointments_live_idx
  on public.clinic_appointments (scheduled_at, id)
  where deleted_at is null and sheet_ref is null;

create index if not exists customers_live_created_idx
  on public.customers (created_at desc, id)
  where deleted_at is null and sheet_ref is null;

create index if not exists treatment_cards_live_created_idx
  on public.treatment_cards (created_at desc, id)
  where sheet_ref is null;

create index if not exists clinic_appointments_sales_idx
  on public.clinic_appointments (sales_id)
  where sales_id is not null;

create or replace function public.search_sheet_customers(q text)
returns setof public.customers
language sql
stable
security invoker
set search_path = ''
as $$
  with k as (
    select lower(btrim(q)) as t,
           regexp_replace(regexp_replace(lower(btrim(q)), '\D', '', 'g'), '^62', '0') as d
  )
  select c.*
  from public.customers c, k
  where c.sheet_ref is not null
    and c.deleted_at is null
    and k.t <> ''
    and (
      strpos(lower(coalesce(c.full_name, '') || ' ' || coalesce(c.phone, '')), k.t) > 0
      or (length(k.d) >= 3
          and strpos(regexp_replace(regexp_replace(coalesce(c.phone, ''), '\D', '', 'g'), '^62', '0'), k.d) > 0)
    )
  order by c.created_at desc, c.id;
$$;

revoke execute on function public.search_sheet_customers(text) from public, anon;
grant execute on function public.search_sheet_customers(text) to authenticated;
