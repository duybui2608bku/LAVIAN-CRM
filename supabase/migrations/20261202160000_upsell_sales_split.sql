-- Sales chia tour khi Master bán thêm DV + trang Lịch sử upsale — openspec `upsell-sales-split`.
-- Chạy SAU 20261202140000_tour_master_upsell.sql (policy treatment_card_items_upsell). Chạy lại an toàn.

-- 1) Sales chia tour của DV upsale (null = không chia). Xoá user → giữ DV, bỏ người chia.
alter table public.treatment_card_items
  add column if not exists shared_sales_id uuid references public.profiles(id) on delete set null;

do $$ begin
  alter table public.treatment_card_items
    add constraint treatment_card_items_shared_sales_upsale check (shared_sales_id is null or is_upsale);
exception when duplicate_object then null;
end $$;

-- 2) Trang /upsells: DV upsale theo ngày (lọc người bán / Sales chia tour ở đây, dữ liệu nhỏ).
create index if not exists treatment_card_items_upsale_idx
  on public.treatment_card_items (created_at desc) where is_upsale;

-- 3) Master insert DV upsale: Sales chia tour (nếu có) phải là user bộ phận sales.
drop policy if exists treatment_card_items_upsell on public.treatment_card_items;
create policy treatment_card_items_upsell on public.treatment_card_items for insert to authenticated
  with check (
    (select public.has_permission('tour.upsell'))
    and is_upsale
    and created_by = (select auth.uid())
    and refunded_at is null
    and refund_amount is null
    and (shared_sales_id is null
      or exists (select 1 from public.profiles p where p.id = shared_sales_id and p.department = 'sales'))
  );
