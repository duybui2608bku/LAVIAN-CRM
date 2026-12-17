# Design: perf-p1-latency

## Cache trong bộ nhớ (`lib/ttl-cache.ts`)
Tách `memo()` sẵn có ở `lib/smax-threads.ts` ra file riêng, thêm tham số `ttl` + `fresh`:
- Lưu **Promise** → 2 request trùng lúc chỉ gọi SMAX 1 lần.
- Lỗi → xoá mục (lần sau gọi lại), quá 500 mục → bỏ mục cũ nhất.
- Cache theo tiến trình server (Vercel Fluid giữ instance ấm nên trúng phần lớn; khác instance thì gọi lại — chấp nhận).

Không dùng `"use cache"` (cần bật `cacheComponents`, đổi cách render toàn app).

## SMAX
- `fetchInboxThreads(from, to, opts, { fresh })`: khoá = JSON tham số, TTL 2 phút. Dữ liệu chỉ đọc sau khi tải (`fetchIgByPhone` có gắn `scanned_phones` — chính là SĐT cache, vô hại).
- `getSmaxReport(from, to, fresh)`: nút Làm mới gửi `fresh = true`; tải lần đầu / đổi ngày dùng cache.
- `threadSnapshots`: cache `fetchThreadMessages(link, limit)` 30 giây theo `link|limit`; lỗi không cache.

## Lead-form
- `leadUser`: đọc `sub` từ payload JWT (chưa kiểm) để chạy `profiles` song song `getUser`; chỉ chấp nhận khi `auth.user.id === profile.id` (getUser đã kiểm chữ ký + phiên).
- `checkLeadCustomer`: bắt đầu `findLeadRow` trước, chờ `leadUser`; sai quyền → trả null, bỏ kết quả (đọc DB không có tác dụng phụ). Voucher lấy bằng embed `vouchers(code, issued_on, kind)` trong cùng select (FK `vouchers.customer_id`), lọc `kind = telesales` ở JS.

## Nhóm dịch vụ
`getServiceGroups()` = `unstable_cache` (admin client, revalidate 600 s). App không có chỗ sửa `service_groups` → không cần tag. Layout bỏ query riêng.

## staleTimes
`experimental.staleTimes.dynamic = 30`. Server action có `revalidatePath` vẫn xoá client cache → sửa xong vẫn thấy ngay. Dữ liệu người khác sửa có thể trễ ≤ 30 s khi quay lại menu (F5 luôn mới).
