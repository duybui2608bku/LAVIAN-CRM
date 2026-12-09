## Context

- Trang Marketing (`getAdsStats`) đã có: hội thoại SMAX trong kỳ (`fetchInboxThreads`), ad_id → campaign (`fetchFbAdCampaigns` + `fetchFbAdCampaignsByIds`), phễu `countPotential` (byCampaign chỉ IG, byWa cho WA).
- Pancake: page WABA theo số WA — WA3455 = `waba_1279140818617686`, WA1791 = `waba_1290032330852779`. Xác thực bằng cookie `jwt` của tài khoản Pancake (query `access_token`, hạn ~90 ngày).
- Đo 2026-12-09: chi tiết hội thoại 8 luồng ≈ 37 lượt/giây, không 429; lật danh sách ~1,2 s/trang (tuần tự) → tránh lật danh sách.

## Decisions

1. **Tra theo SĐT, chỉ khách có tag tiềm năng.** `GET /pages/{page}/conversations/search?q=<SĐT>` → hội thoại đúng `<page>_<SĐT>` + `customers[0].id`; `GET .../conversations/{id}/messages?customer_id=` → `customers[].ad_clicks` (lấy lần bấm mới nhất). Messages API bắt buộc `customer_id` nên cần bước search. Thay vì quét toàn bộ (lật trang danh sách + đọc mọi hội thoại): số lượt gọi tỉ lệ với số KH tiềm năng.
2. **Cache DB `pancake_ad_lookups(page_id, phone) → ad_id, clicked_at, checked_at`.** Vercel serverless mất cache bộ nhớ → lưu DB. Có ad_id → không tra lại (lần bấm đầu đã quyết định nguồn); không có / không thấy hội thoại → tra lại nếu `checked_at` > 6 giờ (Pancake có thể đồng bộ chậm). RLS bật, không policy: chỉ server (admin client) đọc/ghi, sau `requirePermission("marketing.view")`.
3. **`countPotential` nhận thêm `waAdIds: Map<SĐT, ad_id>`.** Khách WA có ad_id → cộng vào `byCampaign[campaign]` (vẫn cộng `byWa`). Thêm `waAdKnown: Record<"WA-xxxx", number>` = số KH tiềm năng của số đó có ad_id. Hàm thuần `waLeadPhones(threads, igByPhone)` trả danh sách (số WA, SĐT) cần tra, cùng cách gộp người như `countPotential` (khách IG→WA tính về IG, không tra).
4. **ad_id WA chưa có trong insights kỳ** → gộp vào danh sách `fetchFbAdCampaignsByIds` cùng ad_id IG.
5. **Lỗi Pancake không chặn trang.** Thiếu `PANCAKE_JWT` / Pancake lỗi → `waAdIds` rỗng, `errors.pancake`; mỗi SĐT lỗi tạm thời → bỏ qua, không ghi cache (lần sau tra lại). 429 → chờ rồi thử lại tối đa 3 lần.
6. **UI:** bảng chiến dịch thêm 3 cột phễu (`count()` → 0 hiện "—"); thẻ số WA thêm dòng "Biết nguồn QC" (`adKnown / potential`), số không nằm trong danh sách Pancake (server trả `pancakeWa: string[]`) → "—".

## Risks / Trade-offs

- Cookie Pancake bị vô hiệu sớm (đã gặp lỗi 103 "Invalid access_token") → cột chiến dịch WA trống tới khi cập nhật `PANCAKE_JWT`; có dòng lỗi báo rõ.
- Lần đầu mở khoảng dài (vd 1 tháng, ~450 KH tiềm năng) ≈ 900 lượt gọi ≈ 25–30 s; các lần sau chỉ đọc DB.
- Gán theo lần bấm QC gần nhất tại lúc tra; khách bấm QC khác sau đó vẫn giữ ad cũ (cache) — chấp nhận.
