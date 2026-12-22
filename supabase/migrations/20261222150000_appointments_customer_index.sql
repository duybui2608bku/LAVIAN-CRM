-- Tăng tốc truy vấn lịch hẹn theo khách (openspec: fast-page-gate). Chạy lại an toàn. Không phụ thuộc file khác.
-- Index sẵn có `clinic_appointments_customer_time_idx` chỉ gồm lịch CRM (sheet_ref is null), nên truy vấn trên MỌI lịch của 1 khách
-- phải quét rộng: journey_due_source (trang Chăm sóc khách hàng), trigger tours_fill_appointment_master (nhận / đổi tour).
-- Bảng ~10.000 dòng: tạo trong chưa tới 1 giây, lúc tạo chỉ tạm chờ ghi lịch hẹn.

create index if not exists clinic_appointments_customer_all_idx
  on public.clinic_appointments (customer_id, scheduled_at desc)
  where deleted_at is null;
