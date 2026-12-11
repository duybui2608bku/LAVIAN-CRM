## Why

Sếp phản ánh các trang danh sách (Quản lý bán hàng, Đặt lịch, Khách hàng…) tải chậm dù bảng chỉ hiện 20 dòng.
Đo ngày 2026-12-11:

- **Server ở xa DB:** Vercel Function vẫn chạy `iad1` (Washington) — header `x-vercel-id: hkg1::iad1::…` —
  trong khi Supabase ở Sydney (`ap-southeast-2`). Mỗi query ~200 ms khứ hồi; trang `/login` (không query nặng) TTFB 0,8–2,3 s.
- **Gửi thừa dữ liệu:** 3.470/4.102 khách là dữ liệu sheet cũ (`sheet_ref`) — mặc định bị ẩn nhưng vẫn được gửi xuống
  trình duyệt: `/customers` ~3,1 MB JSON, `/appointments` và `/customers/bookings` ~1,4 MB chỉ để tra tên khách cho ~300 lịch hẹn
  và để chọn khách ở form Tạo lịch hẹn.
- **DB không phải nút thắt:** query danh sách ~3 ms (EXPLAIN dưới RLS), RLS đã bọc `(select has_permission(...))`.

## What Changes

- `vercel.json` `regions: ["syd1"]` — chạy function cạnh Supabase.
- Khi tắt "Hiện dữ liệu sheet cũ":
  - `/customers` chỉ gửi khách CRM; gõ tìm (dừng 300 ms) mới hỏi DB khách sheet khớp tên/SĐT (hàm SQL `search_sheet_customers`, cùng luật `matchesNameOrPhone`);
    pipeline nhận riêng ngày tạo của khách sheet (~45 KB) để thẻ Data không đổi số
    (giữ hành vi cũ: tìm theo tên/SĐT vẫn ra khách sheet để tránh tạo trùng).
  - `/appointments`, `/customers/bookings` chỉ gửi khách mà lịch hẹn đang tải tham chiếu (+ khách ở `?customer=`).
  - Form Tạo lịch hẹn tự tải danh sách chọn khách gọn (`id, full_name, phone, staff_id`) khi mở, cache trong phiên, xoá cache sau khi tạo.
  - Bật "Hiện dữ liệu sheet cũ" → tải đủ như trước.
- Migration index một phần cho query danh sách không-sheet + index FK `clinic_appointments.sales_id`.

Không đổi: UI, bộ lọc/thống kê phía client, RLS.

## Impact

- Code: `vercel.json`, `app/(app)/customers/customers-view.tsx`, `app/(app)/appointments/page.tsx`,
  `app/(app)/customers/bookings/page.tsx`, `app/(app)/customers/actions.ts`, `lib/supabase/fetch-all.ts` (`fetchByIds`), `components/customers/customer-pipeline.tsx`,
  `app/(app)/appointments/actions.ts` (`loadPickCustomers`), `components/appointments/appointments-manager.tsx` (CreateAppointmentDrawer), `components/customers/customers-manager.tsx`.
- DB: `supabase/migrations/20261211180000_list_speedup.sql` (index + hàm `search_sheet_customers`).
- Đánh đổi: lần gõ tìm đầu ở `/customers` chờ tải khách sheet (~1 lần/phiên); form Tạo lịch hẹn có khách sheet sau ~0,5 s.
