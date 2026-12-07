## Why

Sếp muốn kiểm soát hạn chăm sóc khách thẻ liệu trình bằng tin nhắn SMAX thật, không chỉ nút "Đã hỏi thăm":
1. Master làm xong tour → trong **48 giờ** phải nhắn khách, không thì báo **Quá hạn chăm sóc**.
2. Trước khi khách đến tour → phải nhắn khách **trước 3 ngày**, không thì cảnh báo. Tour cần có **giờ** (hiện chỉ có ngày).

Cột cuối bảng `/care/cards` đổi thành **Trạng thái**.

## What Changes (người dùng chốt 2026-12-03)

- **DB:** `tours.tour_time time` (null = chưa đặt giờ). RPC `journey_due_source` trả thêm `tour_time`.
- **Nhập giờ tour:** ô Giờ (HH:mm, bước 15 phút, không bắt buộc) ở drawer tour (sửa tour thật + Chốt lịch tour dự kiến) và modal Lên tour từ thẻ. Hiển thị giờ cạnh ngày ở bảng Tour + bảng CSKH.
- **Mốc 48h = ngày + giờ tour** (không có giờ → 00:00). Hạn = mốc + 48h.
- **Việc mới "Nhắc trước tour":** khách có tour thật (đã chốt lịch) trong 7 ngày tới. Tin Lavian gửi qua SMAX từ T−7 ngày → "Đã nhắc"; hạn T−3 ngày, quá hạn chưa nhắn → đỏ.
- **"Đã nhắn" lấy từ SMAX:** server đọc 30 tin gần nhất của hội thoại (`customers.thread.link`), lấy giờ tin Lavian gửi gần nhất. Khách không có SMAX / lỗi API → coi như chưa nhắn, ghi chú nhỏ.
- **Cột Trạng thái** (thay nút): tag màu + dòng hạn — hỏi thăm / nhắc tour: Đã nhắn · Chưa nhắn (còn …) · Quá hạn; liệu trình: Đã hẹn · Quá hạn N ngày · Hôm nay · Còn N ngày. Cột Mốc chỉ còn ngày (+ giờ).
- Dòng đã nhắn (SMAX) rời "Cần làm" (vẫn thấy ở "Tất cả"). Nút "Đã hỏi thăm" (ghi nhận tay + ghi chú) giữ, thu gọn thành icon ✓ trong cột Liên hệ.
- Thông báo sáng không đổi (không đếm việc nhắc tour).

## Impact

Migration `supabase/migrations/20261203100000_tour_time.sql`; `lib/care.ts` (+ test), `lib/smax-messages.ts`, `lib/tours.ts`, `lib/cards.ts`, `types/tour.ts`; `app/(app)/care/cards/page.tsx`, `app/(app)/tour/actions.ts`, `app/(app)/cards/actions.ts`; `components/care/care-cards-table.tsx`, `components/tour/{tour-drawer,tour-view}.tsx`, `components/cards/card-drawer.tsx`, `components/common/date-picker.tsx`; `messages/{vi,en}.json`.
