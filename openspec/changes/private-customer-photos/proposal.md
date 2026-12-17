## Why

Ảnh mặt khách trước/sau khi làm và ảnh chuyển khoản đang nằm trên một CDN công khai của bên thứ ba (`cfig.ibytecdn.org`). Đo trên DB 12/12/2026: **29 ảnh tour, 79 ảnh xác nhận cọc, 20 ảnh thanh toán**.

- Ai có đường dẫn đều xem được, không cần đăng nhập, không hết hạn. Nhân viên nghỉ việc vẫn mở được link cũ.
- CRM không xoá được ảnh trên CDN: hàm upload không cần khoá và không có lệnh xoá. Khách yêu cầu xoá ảnh thì không làm được.
- Ma trận quyền Customer 360° ẩn ảnh trước/sau với một số vai trò, nhưng chỉ ẩn đường dẫn; ảnh vẫn mở công khai.
- Dự án đã có sẵn mẫu đúng: bucket riêng tư `ba-photos` và `signPhotos`, nhưng chưa có ảnh nào dùng.

Số ảnh còn ít, nên chuyển ngay rẻ hơn nhiều so với vài tháng nữa.

## What Changes

- Ảnh tour, ảnh xác nhận cọc và ảnh thanh toán lưu ở bucket riêng tư `customer-files` trên Supabase.
- Ảnh xem qua `/api/files/...`: máy chủ kiểm đăng nhập và quyền, rồi chuyển tới đường dẫn tạm hết hạn sau 5 phút.
- Lead-form (không có phiên đăng nhập CRM) tiếp tục tải ảnh bằng token sẵn có, qua máy chủ.
- Chuyển 128 ảnh cũ sang bucket, đổi đường dẫn trong DB, rồi yêu cầu bên CDN xoá bản gốc.
- Ảnh đại diện, tài liệu nội bộ, góp ý: giữ CDN như cũ.

## Capabilities

### New Capabilities
- `private-customer-photos`: ảnh của khách chỉ người có quyền xem được.

### Modified Capabilities

## Impact

- Migration: bucket + policy Storage. Script chuyển ảnh chạy 1 lần ở máy quản trị.
- `app/api/upload/route.ts`, `app/api/files/[...path]/route.ts` (mới), `lib/{upload,tours}.ts`, `components/common/image-upload.tsx`, `components/tour/photo-field.tsx`, `app/lead-form/actions.ts`
- Dung lượng: gói Free có 1 GB Storage. Ảnh tour đã thu nhỏ trước khi tải; theo dõi dung lượng hằng tháng.
- Bản dump DB không kèm ảnh: `ops-safety-net` cần thêm bước sao lưu bucket.
