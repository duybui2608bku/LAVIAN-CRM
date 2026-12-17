# Tasks: perf-p1-latency

## 1. Cache dùng chung
- [x] 1.1 `lib/ttl-cache.ts` (memo có TTL + fresh) + test; `lib/smax-threads.ts` dùng lại

## 2. SMAX
- [x] 2.1 `fetchInboxThreads` cache 2 phút; `getSmaxReport(from, to, fresh)` + nút Làm mới gửi `fresh`
- [x] 2.2 `threadSnapshots` cache 30 giây theo hội thoại

## 3. Lead-form
- [x] 3.1 `leadUser`: `getUser` song song `profiles`
- [x] 3.2 `checkLeadCustomer`: tìm khách song song xác thực, voucher embed cùng select

## 4. Nhóm dịch vụ + điều hướng
- [x] 4.1 `getServiceGroups()` cache 10 phút cho layout + lead-form
- [x] 4.2 `experimental.staleTimes.dynamic = 30`

## 5. Kiểm chứng
- [x] 5.1 tsc + eslint + test
