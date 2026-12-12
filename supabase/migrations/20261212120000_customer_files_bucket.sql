-- Kho ảnh khách RIÊNG TƯ: ảnh trước/sau của tour, ảnh xác nhận cọc, ảnh chuyển khoản (openspec private-customer-photos).
-- CHẠY TRƯỚC khi deploy app (app tải ảnh mới vào bucket này; thiếu bucket → tải ảnh báo lỗi). Chạy lại an toàn.
-- Cố ý KHÔNG tạo policy storage.objects nào cho bucket này: trình duyệt không đọc / ghi thẳng được,
-- chỉ server (secret key) sau khi kiểm quyền — /api/upload (ghi) và /api/files/<loại>/<tên> (xem, link tạm 5 phút).
-- Path trong bucket: <tour|deposit|payment>/<uuid>.<ext>

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('customer-files', 'customer-files', false, 10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/avif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
