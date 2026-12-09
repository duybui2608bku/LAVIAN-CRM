## Why

- SMAX không trả ad_id cho khách WhatsApp → trang Marketing không gán được khách WA vào chiến dịch; phễu theo chiến dịch đã bị ẩn ("số WA dùng chung nhiều camp → sai"), chỉ còn phễu theo số WA.
- Hai số WA3455, WA1791 đã nối Pancake (WhatsApp Cloud API). Pancake lưu `ad_clicks` (ad_id + giờ bấm) cho từng khách — đã kiểm tay tuần 30/11–06/12: 73,8% khách mới có ad_id, 100% ad_id tra ra chiến dịch qua Graph.

## What Changes

- **Gán khách WA vào chiến dịch qua Pancake:** với khách WA có tag tiềm năng (phone / booking / bookings-deposit / purchase) nhắn vào số đã nối Pancake, tra ad_id lần bấm gần nhất → chiến dịch FB (như khách IG đang làm với `instagram.ad_id`).
- **Bảng Chiến dịch (Marketing):** hiện lại 3 cột KH tiềm năng / Đặt lịch / Đến cơ sở theo chiến dịch (WA qua Pancake + IG qua SMAX), cả bảng desktop lẫn danh sách mobile.
- **Khối "Theo số WA":** thêm dòng **Biết nguồn QC** = % KH tiềm năng của số đó tra được ad_id; số chưa nối Pancake hiện "—".
- **Nhanh:** chỉ tra khách có tag (vài chục–vài trăm người/kỳ, không quét cả nghìn hội thoại): `search?q=<SĐT>` → `messages` lấy `ad_clicks`, 8 luồng song song. Kết quả lưu bảng `pancake_ad_lookups`: có ad_id → dùng mãi; không có / không thấy → tra lại sau 6 giờ. Lần mở sau chỉ đọc DB.
- Pancake lỗi / thiếu `PANCAKE_JWT` → trang vẫn chạy như cũ, báo 1 dòng lỗi.

## Non-goals

- Không dùng số liệu CRM (stage, lịch hẹn) — phễu vẫn theo tag SMAX.
- Không đếm % biết ad_id trên toàn bộ khách mới (cần quét toàn bộ hội thoại Pancake, chậm) — chỉ trên KH tiềm năng.
- Không tự nối thêm số WA vào Pancake; số mới nối → thêm vào bảng ánh xạ trong code.
- Không xử lý khách `@lid` của SMAX (không có SĐT; tag luôn nằm ở hội thoại SĐT nên phễu không đổi).

## Impact

- `supabase/migrations/20261209100000_pancake_ad_lookups.sql` (bảng cache, RLS bật, không policy)
- `lib/pancake.ts` (mới, server-only), `lib/smax-inbox.ts` (+ test), `app/(app)/marketing/actions.ts`, `components/marketing/ads-stats.tsx`, `messages/{vi,en,id}.json`
- Env mới `PANCAKE_JWT` (`.env.local` + Vercel)
