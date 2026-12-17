# Proposal: perf-p1-latency

## Why
Phân tích 2026-12-07: server Vercel chạy ở `iad1` (Mỹ) trong khi Supabase ở Sydney và SMAX ở Việt Nam, nên mỗi lượt gọi tốn ~200 ms. Đổi region (P0) là việc người dùng làm trên Vercel. P1 giảm **số lượt gọi nối tiếp** và **gọi lặp SMAX** trong code — vẫn có lợi sau khi đổi region (SMAX vẫn ở xa).

## What Changes
- **SMAX (Báo cáo SMAX + Marketing):** cache ngắn (2 phút) kết quả `fetchInboxThreads` theo tham số; 2 trang cùng khoảng ngày dùng chung. Nút **Làm mới** ở Báo cáo SMAX bỏ qua cache.
- **`/care/cards`:** cache ngắn (30 giây) tin nhắn SMAX theo hội thoại → bấm "Đã hỏi thăm" (trang render lại) không đọc lại SMAX từng khách.
- **Lead-form:** xác thực token (`getUser`) chạy song song đọc `profiles`; `checkLeadCustomer` tìm khách song song xác thực và lấy voucher trong cùng 1 select (5 lượt nối tiếp → 2).
- **Nhóm dịch vụ (`service_groups`):** cache 10 phút ở server cho layout + lead-form (bảng chỉ sửa bằng SQL).
- **Điều hướng:** `experimental.staleTimes.dynamic = 30` — quay lại menu vừa mở trong 30 giây hiện ngay.

## Non-goals
- **Không** bỏ query `profiles` trùng giữa proxy và layout: muốn bỏ phải để layout/action tin 1 header do proxy đặt (cần ký HMAC, dễ hở quyền); sau khi đổi region lượt này chỉ còn ~vài ms → không đáng.
- Không stream cột SMAX ở `/care/cards`: hạn nhắn (đã nhắn / quá hạn) quyết định dòng nằm tab nào → dòng sẽ nhảy tab khi dữ liệu về.
- Không đổi DB, không phân trang server (P2).

## Impact
- `lib/smax-threads.ts`, `lib/smax-messages.ts`, `lib/ttl-cache.ts` (mới), `app/(app)/customers/smax-report/actions.ts`, `components/customers/smax-report-view.tsx`, `lib/lead-auth.ts`, `app/lead-form/actions.ts`, `app/lead-form/page.tsx`, `app/(app)/layout.tsx`, `lib/service-groups.ts` (mới), `next.config.ts`.
- Số liệu SMAX có thể trễ tối đa 2 phút (báo cáo) / 30 giây (CSKH) nếu không bấm Làm mới.
