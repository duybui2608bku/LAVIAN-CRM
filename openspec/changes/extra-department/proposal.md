# Bộ phận kiêm nhiệm

## Why
Chủ dự án yêu cầu (27/12/2026): một nhân viên giữ được 2 vai trò, trước mắt là Telesales kiêm Chăm sóc khách hàng. Hiện mỗi tài khoản chỉ có một bộ phận.

## What Changes
- Hồ sơ nhân viên có thêm bộ phận kiêm nhiệm. Quyền = gộp quyền của bộ phận chính và bộ phận kiêm nhiệm, ở cả giao diện, server action và RLS.
- Trang Người dùng: chọn Kiêm nhiệm trong drawer sửa; cột Bộ phận hiện cả hai; lọc theo bộ phận tính cả kiêm nhiệm.
- Tài liệu của bộ phận kiêm nhiệm xem được và có thông báo khi đăng mới.
- Bộ phận chính vẫn quyết định danh sách chọn nhân viên, báo cáo, nhóm nghỉ phép, phạm vi "chỉ của mình".

## Không làm
- Chỉ cho kiêm nhiệm Chăm sóc khách hàng. Sales, Master, Telesales và các Leader còn luật riêng theo bộ phận (đổi trạng thái khách đến, nhận tour, báo cáo, duyệt nghỉ), gộp quyền thôi thì dùng được một nửa.

## Impact
- Migration `20261227150000_extra_department.sql`, chạy trước khi deploy.
- `lib/{auth,menu,assistant,assistant-knowledge}.ts`, `types/user.ts`, `app/(app)/users/`, `components/users/users-manager.tsx`, `messages/*.json`

## Lưu ý
Lúc sửa, bộ phận Telesales đã có đủ mọi quyền của Chăm sóc khách hàng (`care.view`, `care.edit`, `appointments.edit`). Gán kiêm nhiệm cho Telesales chỉ thêm tài liệu dành riêng cho CSKH, và giữ quyền CSKH nếu sau này bỏ khỏi Telesales.
