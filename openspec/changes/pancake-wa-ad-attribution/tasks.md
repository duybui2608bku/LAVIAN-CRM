## 1. DB
- [x] 1.1 Migration `pancake_ad_lookups` (khoá page_id + phone, RLS bật không policy) — đã chạy trên Supabase 2026-12-09 (server đọc/ghi được, anon bị chặn)

## 2. Server
- [x] 2.1 `lib/smax-inbox.ts`: `waLeadPhones`, `countPotential` nhận `waAdIds` → byCampaign + `waAdKnown` (+ test)
- [x] 2.2 `lib/pancake.ts`: bảng số WA → page Pancake; ít khách → tìm từng SĐT, nhiều → tải danh sách hội thoại "từ quảng cáo" theo offset; đọc chi tiết 8 luồng; cache DB ("không có QC" chỉ tra lại trong 6 giờ đầu khách xuất hiện)
- [x] 2.3 `getAdsStats`: nối Pancake vào `fetchPotential`, ad_id WA vào `fetchFbAdCampaignsByIds`, trả `pancakeWa` + `errors.pancake`

## 3. UI
- [x] 3.1 Bảng chiến dịch + danh sách mobile: cột KH tiềm năng / Đặt lịch / Đến cơ sở
- [x] 3.2 Thẻ "Theo số WA": dòng Biết nguồn QC ("—" khi chưa nối Pancake); i18n vi/en/id

## 4. Kiểm tra
- [x] 4.1 tsc + eslint + test (`lib/smax-inbox.test.ts` 14/14)
- [x] 4.2 Đo trên dữ liệu thật, chưa cache: 1 tuần 117 KH tiềm năng WA → 9–10 s; 1 tháng 472 → 23 s; lần sau 0 lượt gọi Pancake
- [ ] 4.3 Thêm `PANCAKE_JWT` vào Vercel, xem trang Marketing trên trình duyệt
