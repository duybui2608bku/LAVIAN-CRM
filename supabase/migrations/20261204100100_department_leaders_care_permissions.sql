-- Mục đích: quyền mặc định cho Master Leader / Sales Leader / CSKH + cho Leader làm việc như bộ phận gốc ở DB
--           (openspec add-leader-care-departments). Admin chỉnh tiếp quyền ở /users → Phân quyền.
-- Thứ tự: SAU 20261204100000_department_leaders_care_enum.sql. Chạy lại an toàn
--         (seed chỉ thêm khi chưa có dòng — không ghi đè quyền admin đã chỉnh).
--
--   Bộ phận            | Quyền
--   technician_leader  | tour: xem, sửa, xoá, bán thêm DV          (thấy mọi tour, không giới hạn "tour của mình")
--   sales_leader       | khách: xem · bán hàng: xem/sửa/xoá · thẻ: xem/sửa · dịch vụ: xem
--   customer_care      | khách: xem/sửa · bán hàng: sửa · dịch vụ: xem · chăm sóc KH: xem/sửa

insert into public.department_permissions (department, permissions) values
  ('technician_leader', array['tour.view', 'tour.edit', 'tour.delete', 'tour.upsell']),
  ('sales_leader', array['customers.view', 'appointments.view', 'appointments.edit', 'appointments.delete',
                         'cards.view', 'cards.edit', 'services.view']),
  ('customer_care', array['customers.view', 'customers.edit', 'appointments.edit', 'services.view',
                          'care.view', 'care.edit'])
on conflict (department) do nothing;

-- Khách đến chưa có Sales → báo cả Sales Leader (họ Sales).
create or replace function public.notify_appointment_change()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_actor uuid := coalesce(auth.uid(), case when tg_op = 'INSERT' then new.created_by end);
  v_done uuid[] := '{}';
  v_ref text := 'appt:' || new.id;
  v_data jsonb;
  v_sales uuid[];
begin
  if new.deleted_at is not null and (tg_op = 'INSERT' or old.deleted_at is not null) then
    return new;
  end if;

  select jsonb_build_object('customer', c.full_name, 'customer_id', new.customer_id, 'scheduled_at', new.scheduled_at,
           'old_at', case when tg_op = 'UPDATE' then old.scheduled_at end)
    into v_data
  from public.customers c where c.id = new.customer_id;

  if tg_op = 'UPDATE' and (new.deleted_at is not null
      or (new.visit_status = 'cancelled' and old.visit_status is distinct from 'cancelled')) then
    perform public.notify_appointment_roles(array[new.staff_id], array[new.sales_id], array[new.technician_id],
      'appointment_cancelled', v_data, new.customer_id, new.scheduled_at, v_ref, v_actor, v_done);
    return new;
  end if;

  if new.checked_in and (tg_op = 'INSERT' or not old.checked_in) then
    v_sales := case when new.sales_id is not null then array[new.sales_id]
      else array(select p.id from public.profiles p where p.department::text in ('sales', 'sales_leader')) end;
    v_done := public.notify_appointment_roles(array[new.staff_id], v_sales, array[new.technician_id],
      'appointment_arrived', v_data, new.customer_id, new.scheduled_at, v_ref, v_actor, v_done);
  end if;

  if tg_op = 'UPDATE' and new.scheduled_at is distinct from old.scheduled_at then
    v_done := public.notify_appointment_roles(array[new.staff_id], array[new.sales_id], array[new.technician_id],
      'appointment_rescheduled', v_data, new.customer_id, new.scheduled_at, v_ref, v_actor, v_done);
  end if;

  if new.sales_id is not null and (tg_op = 'INSERT' or new.sales_id is distinct from old.sales_id) then
    v_done := public.notify_appointment_roles('{}', array[new.sales_id], '{}',
      'appointment_assigned', v_data, new.customer_id, new.scheduled_at, v_ref, v_actor, v_done);
  end if;

  if tg_op = 'INSERT' then
    perform public.notify_appointment_roles(array[new.staff_id], '{}', '{}',
      'appointment_created', v_data, new.customer_id, new.scheduled_at, v_ref, v_actor, v_done);
  end if;
  return new;
end;
$function$;

-- Master bán thêm DV, chia doanh số cho Sales hoặc Sales Leader.
drop policy if exists treatment_card_items_upsell on public.treatment_card_items;
create policy treatment_card_items_upsell on public.treatment_card_items
  for insert to authenticated
  with check (
    (select public.has_permission('tour.upsell')) and is_upsale
    and created_by = (select auth.uid())
    and refunded_at is null and refund_amount is null
    and (shared_sales_id is null or exists (
      select 1 from public.profiles p
      where p.id = treatment_card_items.shared_sales_id and p.department::text in ('sales', 'sales_leader')))
  );

-- Ảnh trước/sau: CSKH không xem (giống Telesales — khớp c360Access ở lib/customer-360.ts).
create or replace function public.can_access_ba_photos()
 returns boolean
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select public.has_permission('customers.view', 'customers.edit', 'appointments.view', 'appointments.edit')
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid())
        and (role = 'admin' or department is null
             or department::text not in ('telesales', 'telesales_leader', 'customer_care'))
    );
$function$;

-- Kiểm tra:
--   select department, permissions from public.department_permissions order by 1;
