## Context

Các cột ảnh lưu chuỗi URL; giao diện đưa thẳng vào `<Image src>` ở khoảng 10 chỗ. `tourPatchSchema` và lead-form đòi URL `https`.

## Goals / Non-Goals

**Goals:** không có đường dẫn công khai tới ảnh khách; sửa ít chỗ nhất.

**Non-Goals:** đóng dấu ảnh, chống chụp màn hình, dùng lại bảng `appointment_photos`.

## Decisions

1. **DB lưu `/api/files/<loại>/<uuid>.<đuôi>`**, không lưu signed URL (hết hạn) và không lưu path trần (phải sửa mọi nơi hiển thị). Giao diện giữ nguyên vì chuỗi này dùng được ngay làm `src`.
2. **3 loại ảnh, quyền theo loại** (`canViewFile` trong `lib/customer-files.ts`), khớp nơi ảnh đang hiện:
   - `tour`: `c360Access().photos` hoặc `tour.view`.
   - `deposit`: xem được tài chính, hoặc `customers.view` / `appointments.view` / `cards.view` (ảnh cọc hiện ở các danh sách này).
   - `payment`: xem được tài chính, hoặc `cards.view` / `cards.edit`.
   - Không đủ quyền hoặc không có file đều trả 404, để không lộ file nào tồn tại.
3. **Trả 302 tới signed URL 5 phút**, `Cache-Control: private, max-age=240`. Ảnh không chảy qua Vercel nên không tốn băng thông máy chủ.
4. **Route tự đọc bằng client quyền server sau khi kiểm quyền;** bucket không mở policy nào cho `authenticated`. Kiểm ở một chỗ, không phải giữ đồng bộ policy Storage với ma trận quyền.
5. **Không tra từng tour / khách chứa file.** Tên file là uuid nên không dò được; ai mở được đường dẫn thì đã thấy ảnh đó trong CRM. Ma trận 360° hiện cho Master xem ảnh tour của khách, nên kiểm theo tour không chặt hơn mà thêm 1 truy vấn cho mỗi ảnh.
6. **Lead-form** hiện ảnh vừa tải ngay từ máy; ảnh cọc cũ thì `checkLeadCustomer` trả kèm link tạm. Token lead-form chỉ tải được ảnh cọc.
7. **Chỉ chấp nhận URL dạng `/api/files/…` cho 3 loại này** ở schema phía server, nên không ai chèn lại link ngoài.

## Risks / Trade-offs

- [Chuyển ảnh giữa chừng bị lỗi] → script làm từng ảnh: tải về → tải lên → so kích thước → đổi đường dẫn; chạy lại bỏ qua ảnh đã xong. Giữ file đối chiếu cũ/mới ở máy quản trị.
- [CDN không xoá bản gốc] → ngoài tầm kiểm soát; ghi lại yêu cầu và báo sếp.
- [Hết 1 GB] → với ảnh đã thu nhỏ còn xa; khi lên gói Pro có 100 GB.

## Migration Plan

Tạo bucket → deploy app nhận cả URL cũ và mới → chạy script chuyển → bỏ nhánh chấp nhận URL CDN → gửi yêu cầu xoá cho bên CDN.

## Open Questions

- Ai liên hệ chủ CDN để xoá 128 ảnh cũ?
- Có cần khách ký đồng ý lưu ảnh không? (pháp lý, ngoài phạm vi mã)
