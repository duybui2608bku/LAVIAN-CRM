-- Quyền người giới thiệu cho form Tạo nhanh + thông báo Telesales dẫn tới đúng khách.
-- Phụ thuộc: 20261128100000 (notify_users), 20261130130000 (notify_card_change), 20261202180000 (referrers).
-- Chạy lại an toàn. Chạy trước hay sau khi deploy app đều được: app cũ bỏ qua `?customer=`.

-- 1. Người giới thiệu: ai tạo được lịch hẹn (form Tạo nhanh khách) cũng chọn / thêm được. Sửa, xoá giữ nguyên referrals.edit.
drop policy if exists referrers_read on public.referrers;
create policy referrers_read on public.referrers for select to authenticated
  using ((select public.has_permission('customers.view', 'customers.edit', 'appointments.edit', 'referrals.view')));

drop policy if exists referrers_insert on public.referrers;
create policy referrers_insert on public.referrers for insert to authenticated
  with check ((select public.has_permission('customers.edit', 'appointments.edit', 'referrals.edit')));

-- 2. Lịch hẹn: link của Telesales kèm khách (Sales đã có sẵn).
create or replace function public.notify_appointment_roles(
  p_tele uuid[], p_sales uuid[], p_master uuid[], p_kind text, p_data jsonb, p_customer uuid, p_at timestamptz,
  p_ref text, p_actor uuid, p_skip uuid[])
returns uuid[] language plpgsql security definer set search_path to '' as $function$
declare
  v uuid[] := coalesce(p_skip, '{}');
begin
  v := v || public.notify_users(p_tele, p_kind, p_data, '/customers/bookings?customer=' || p_customer, p_ref, p_actor, v);
  v := v || public.notify_users(p_sales, p_kind, p_data, '/appointments?customer=' || p_customer, p_ref, p_actor, v);
  v := v || public.notify_users(p_master, p_kind, p_data,
    '/tour?month=' || to_char(p_at at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM'), p_ref, p_actor, v);
  return v;
end;
$function$;

-- 3. Bán thẻ: báo Telesales của khách, link kèm khách. Phần còn lại giữ nguyên bản 20261130130000.
create or replace function public.notify_card_change()
returns trigger language plpgsql security definer set search_path to '' as $function$
declare
  v_actor uuid := auth.uid();
  v_ref text := 'card:' || new.id;
  v_admins uuid[] := array(select p.id from public.profiles p where p.role = 'admin');
  v_data jsonb;
begin
  select jsonb_build_object('customer', c.full_name, 'code', new.code, 'amount', new.refund_amount)
    into v_data
  from public.customers c where c.id = new.customer_id;

  if tg_op = 'INSERT' then
    perform public.notify_users(
      array(select c.staff_id from public.customers c
            join public.profiles s on s.id = c.staff_id and s.department::text in ('telesales', 'telesales_leader')
            where c.id = new.customer_id),
      'card_created', v_data, '/customers?customer=' || new.customer_id, v_ref, v_actor, '{}');
  elsif new.refunded_at is not null and old.refunded_at is null then
    perform public.notify_users(v_admins || new.created_by || new.refund_requested_by,
      'card_refunded', v_data, '/cards', v_ref, v_actor, '{}');
  elsif new.cancelled_at is not null and old.cancelled_at is null then
    perform public.notify_users(array[new.created_by], 'card_cancelled', v_data, '/cards', v_ref, v_actor, '{}');
  elsif new.refund_requested_at is not null and old.refund_requested_at is null then
    perform public.notify_users(v_admins, 'card_refund_requested',
      v_data || jsonb_build_object('amount', new.refund_request_amount,
        'by', (select p.user_name from public.profiles p where p.id = new.refund_requested_by)),
      '/cards', v_ref, v_actor, '{}');
  elsif new.refund_requested_at is null and old.refund_requested_at is not null then
    perform public.notify_users(array[old.refund_requested_by], 'card_refund_rejected',
      v_data || jsonb_build_object('amount', old.refund_request_amount), '/cards', v_ref, v_actor, '{}');
  end if;
  return new;
end;
$function$;

-- 4. Đến giờ liên hệ lại (cron mỗi 5 phút): link kèm khách.
create or replace function public.notify_follow_ups_due()
returns void language sql security definer set search_path to '' as $function$
  insert into public.notifications (user_id, kind, data, link)
  select c.staff_id,
         'follow_up_due',
         jsonb_build_object('customer_id', c.id, 'customer', c.full_name, 'follow_up_at', c.follow_up_at),
         '/customers/potential?customer=' || c.id
  from public.customers c
  join public.profiles s on s.id = c.staff_id
    and s.status = 'active'
    and s.department::text in ('telesales', 'telesales_leader')
  where c.stage in ('potential', 'consider')
    and c.deleted_at is null
    and c.follow_up_at is not null
    and c.follow_up_at <= now()
    and c.follow_up_at > now() - interval '1 day'
    and not exists (
      select 1 from public.notifications n
      where n.kind = 'follow_up_due'
        and n.user_id = c.staff_id
        and n.data->>'customer_id' = c.id::text
        and (n.data->>'follow_up_at')::timestamptz = c.follow_up_at
    );
$function$;
