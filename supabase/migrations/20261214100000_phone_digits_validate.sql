-- Chặn 2 khách cùng SĐT khác cách viết + xác nhận 2 ràng buộc lịch hẹn (openspec/changes/codebase-slim-down, việc 4.1 + 4.2).
-- Không phụ thuộc file khác. Chạy lại an toàn. Không đổi dữ liệu.
-- Kiểm 14/12/2026 trên DB thật: 0 cặp SĐT trùng, 0 lịch hẹn vi phạm → chạy được ngay.
--
-- 1. customers_phone_digits_uidx: "0812-0000-1243", "+62 812 0000 1243", "81200001243" là cùng một số.
--    Index cũ customers_phone_active_uidx (so nguyên văn) giữ lại cho truy vấn phone = '…'.
-- 2. VALIDATE: lịch "Đã thực hiện" phải có Master, lịch "Đang thực hiện" phải có người làm — áp cho cả dòng cũ.

create unique index if not exists customers_phone_digits_uidx
  on public.customers (regexp_replace(regexp_replace(phone, '\D', '', 'g'), '^(62|0)', ''))
  where deleted_at is null and phone ~ '\d';

alter table public.clinic_appointments validate constraint clinic_appointments_done_needs_master;
alter table public.clinic_appointments validate constraint clinic_appointments_in_progress_needs_staff;

-- Bỏ: drop index if exists public.customers_phone_digits_uidx;
