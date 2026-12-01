-- Mục đích: Master của lịch hẹn = đúng Master thực hiện tour (yêu cầu sếp 2026-12-01).
--   Trước: Master nhận tour chỉ điền vào lịch cùng khách cùng ngày khi lịch CHƯA có Master → Sales chọn sẵn người A
--   mà Master B nhận tour thì lịch vẫn hiện A.
--   Nay: tour thật có Master → ghi đè Master của lịch cùng khách cùng ngày (kể cả lịch Đang / Đã thực hiện).
--   Phần gỡ Master cũ khi trả / đổi / dời / xoá tour giữ nguyên như 20261127120000_card_tour_single_source.sql.
--   Lưu ý: lịch chỉ có 1 Master → khách có nhiều tour cùng ngày do nhiều Master khác nhau thì lịch hiện người nhận sau cùng.
-- Thứ tự chạy: sau 20261127120000_card_tour_single_source.sql (trigger tours_fill_appointment_master đã tồn tại).
-- Dữ liệu cũ: không cần cập nhật (kiểm tra 2026-12-01: 0 lịch lệch Master so với tour).
-- Idempotent — chạy lại an toàn. Dán vào Supabase SQL Editor chạy tay.

create or replace function public.tours_fill_appointment_master()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_was boolean := tg_op = 'UPDATE' and old.technician_id is not null and old.deleted_at is null and not old.planned;
  v_is  boolean := new.technician_id is not null and new.deleted_at is null and not new.planned;
begin
  -- Tour rời lịch cũ (trả / đổi Master / dời ngày / đổi khách / xoá / về dự kiến) → gỡ Master cũ khỏi lịch ngày cũ,
  -- trừ lịch Đang / Đã thực hiện (check DB cần Master) hoặc Master đó còn tour thật khác cùng khách cùng ngày.
  if v_was and (not v_is or new.technician_id <> old.technician_id or new.tour_date <> old.tour_date
                or new.customer_id <> old.customer_id) then
    update public.clinic_appointments a
    set technician_id = null
    where a.deleted_at is null
      and a.customer_id = old.customer_id
      and (a.scheduled_at at time zone 'Asia/Ho_Chi_Minh')::date = old.tour_date
      and a.technician_id = old.technician_id
      and a.visit_status not in ('in_progress', 'done')
      and not exists (
        select 1 from public.tours t
        where t.id <> new.id and t.customer_id = old.customer_id and t.tour_date = old.tour_date
          and t.technician_id = old.technician_id and t.deleted_at is null and not t.planned);
  end if;
  -- Tour thật có Master → Master của lịch cùng khách cùng ngày = Master nhận tour (ghi đè Master Sales chọn trước).
  if v_is then
    update public.clinic_appointments a
    set technician_id = new.technician_id
    where a.deleted_at is null
      and a.customer_id = new.customer_id
      and (a.scheduled_at at time zone 'Asia/Ho_Chi_Minh')::date = new.tour_date
      and a.technician_id is distinct from new.technician_id;
  end if;
  return new;
end;
$$;

revoke execute on function public.tours_fill_appointment_master() from public, anon, authenticated;
