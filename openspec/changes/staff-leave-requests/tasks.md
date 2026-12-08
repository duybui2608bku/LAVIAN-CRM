## 1. DB
- [x] 1.1 Migration `leave_requests` + trigger ép giá trị / chặn trùng / kiểm chuyển trạng thái + RLS + quyền cột
- [x] 1.2 Trigger thông báo: đơn mới → admin; duyệt / từ chối / huỷ → người xin

## 2. Server
- [x] 2.1 `types/leave.ts`, `lib/leave.ts` (số ngày, xếp làn lịch) + test
- [x] 2.2 Server actions: tạo, huỷ, duyệt / từ chối

## 3. UI
- [x] 3.1 `/leave`: đơn của tôi + Modal tạo đơn + lọc ngày
- [x] 3.2 `/leave/approvals` (admin): tab trạng thái, lọc ngày/bộ phận, Modal duyệt/từ chối
- [x] 3.3 `/leave/calendar`: lưới tháng thanh nối ngày + panel ngày chọn + lọc
- [x] 3.4 Menu sidebar, icon + chữ thông báo, i18n vi/en/id

## 4. Kiểm tra
- [x] 4.1 tsc + eslint + test `lib/leave`, `lib/notifications`
- [x] 4.2 Chạy migration `20261208100000_leave_requests.sql` trên Supabase (2026-12-08, kịch bản thử rollback: ép giá trị, chặn trùng, chặn tự duyệt, admin duyệt, anon bị chặn, thông báo — đạt)
- [ ] 4.3 Xem 3 trang trên trình duyệt
