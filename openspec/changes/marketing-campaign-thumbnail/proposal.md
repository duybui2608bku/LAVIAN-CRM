## Why
Bảng chiến dịch trang Marketing chỉ có tên chiến dịch — tên kiểu "WA3455 + IG - HOT…" khó nhận ra đang chạy mẫu quảng cáo nào. Cần ảnh thumbnail của quảng cáo ngay cạnh cột Trạng thái.

## What Changes
- Thêm cột **thumbnail** (ảnh 40×40) ngay sau cột Trạng thái trên bảng desktop: ảnh của 1 quảng cáo trong chiến dịch.
- Lấy ảnh **không tốn thêm request**: lồng `ads.limit(1){creative{thumbnail_url}}` vào lệnh `/campaigns` sẵn có của `fetchFbCampaignMeta` (đã lồng `adsets{destination_type}`).
- Không lưu DB: link fbcdn có hạn (`oe=`), mỗi lần tải trang lấy link mới.
- Không có ảnh (chiến dịch lưu trữ / lỗi meta) → ô trống "—".

## Impact
- `lib/marketing.ts` (+`FbCampaign.thumbnail`), `lib/marketing.test.ts`, `components/marketing/ads-stats.tsx`, `messages/{vi,en,id}.json`.
- Không đổi DB.
