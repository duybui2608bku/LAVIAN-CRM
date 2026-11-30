-- Mục đích (openspec tour-audit-history, 30/11/2026): "Lịch sử thao tác" trong drawer tour.
--   Nhật ký tour đã ghi vào card_audit (trigger tours_audit) nhưng chỉ người xem thẻ đọc được, và chỉ tour gắn thẻ.
--   1. tours_audit theo dõi thêm: planned (chốt lịch tour dự kiến), ảnh trước / sau / khác.
--   2. card_audit_read: người có quyền tour đọc nhật ký của bảng tours (giống policy tours_read, không lọc theo dòng).
-- Thứ tự: SAU 20261130110000_db_sync_notes_append.sql. Chạy lại an toàn.

drop trigger if exists tours_audit on public.tours;
create trigger tours_audit
  after insert or update of tour_date, service_detail, service_session, card_item_id, customer_id, service_id,
    technician_id, confirmed_at, deleted_at, planned, before_images, after_images, extra_images or delete
  on public.tours for each row execute function public.card_audit_log();

drop policy if exists card_audit_read on public.card_audit;
create policy card_audit_read on public.card_audit for select to authenticated
  using ((select public.is_admin())
    or (card_id is not null and (select public.has_permission('cards.view')))
    or (table_name = 'tours' and (select public.has_permission('tour.view', 'tour.edit', 'tour.delete'))));
