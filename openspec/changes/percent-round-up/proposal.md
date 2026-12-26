# Phần trăm làm tròn lên số nguyên

## Why
Chủ dự án yêu cầu (26/12/2026): các bảng báo cáo hiện "12,1%" khó đọc, mọi số thập phân làm tròn lên.

## What Changes
- Mọi phần trăm trên màn hình hiện số nguyên, luôn làm tròn lên: 12,1% thành 13%. Dùng chung `formatPct` (`lib/percent.ts`).
- Áp dụng ở Báo cáo, Báo cáo Telesales / Sales / Master, Báo cáo SMAX, Quản lý bán hàng, Marketing, Phân tích khách tiềm năng, câu trả lời của Trợ lý CRM.

## Không làm
- Tiền viết gọn (200,56 Tr) giữ số lẻ: làm tròn lên thì lệch tới gần 1 tỷ với số tính bằng tỷ.
- Tỉ lệ cấu hình (Hoa hồng 0,5%) và nửa ngày nghỉ (0,5) giữ nguyên, đó là số đúng chứ không phải kết quả chia.
- Phần trăm đã thu ở hồ sơ khách giữ cách làm tròn cũ, để khách còn nợ ít không bị hiện 100% nhiều hơn.
- Không đổi số lưu trong DB, không đổi cách sắp xếp (vẫn theo số thật).

## Impact
- `lib/percent.ts` (+ test), `lib/assistant-{data,knowledge}.ts`, `components/{reports,marketing,customers,layout}/`.
