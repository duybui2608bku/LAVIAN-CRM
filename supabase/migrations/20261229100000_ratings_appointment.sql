-- Link đánh giá riêng của từng lịch (openspec/changes/review-link-per-visit): ghi lại lịch hẹn, mỗi lịch tối đa 1 lượt.
-- Chạy TRƯỚC khi đưa bản app mới lên. Phụ thuộc 20261228150000_ratings.sql. Chạy lại an toàn.

-- null = gửi từ link dùng chung /review (ẩn danh), hoặc lịch đã bị xoá hẳn.
alter table public.ratings add column if not exists appointment_id uuid
  references public.clinic_appointments (id) on delete set null;

-- Nhiều dòng null vẫn được.
create unique index if not exists ratings_appointment_uidx on public.ratings (appointment_id);

notify pgrst, 'reload schema';
