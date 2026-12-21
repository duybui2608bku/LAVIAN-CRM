-- Kiểm tra booking: tách trạng thái cho rõ (openspec/changes/booking-check).
-- no_date = khách chưa chốt ngày (ảo), wrong_date = khách chốt ngày khác, cancelled = khách đã huỷ / xin dời.
-- Phụ thuộc 20261221150000. Chạy TRƯỚC khi đưa bản app mới lên. Chạy lại an toàn, không sửa dữ liệu.
-- 'not_agreed' giữ lại cho kết quả cũ: app mới coi là chưa kiểm tra.
alter table public.booking_checks drop constraint if exists booking_checks_verdict_check;
alter table public.booking_checks add constraint booking_checks_verdict_check
  check (verdict in ('agreed', 'no_date', 'wrong_date', 'cancelled', 'unclear', 'no_chat', 'not_agreed'));
