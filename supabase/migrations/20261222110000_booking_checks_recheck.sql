-- Kiểm tra booking: bản cũ chỉ đọc 1 hội thoại nên khách chốt lịch ở số WA khác bị báo ảo (openspec/changes/booking-check).
-- Đưa các kết quả AI chưa "Ổn" về "Chưa kiểm tra" để leader bấm kiểm tra lại. Kết luận Thật / Ảo của leader giữ nguyên.
-- Chạy SAU khi đưa bản app mới lên. Phụ thuộc 20261221170000. Chạy lại an toàn (chỉ phải bấm kiểm tra lại).
update public.booking_checks set checked_for = null
where verdict is distinct from 'agreed' and checked_for is not null;
