# Đồng nhất màu toàn hệ thống

## Why
Chủ dự án (30/12/2026): bảng dưới phải dùng 3 màu của biểu đồ trên, toàn hệ thống không dùng quá nhiều màu.

## What Changes
| Vai trò | Màu |
|---|---|
| Số liệu, nhóm cột, biểu tượng | tím → cam → hồng, theo thứ tự |
| Biểu đồ hơn 3 mục | sắc nhạt của 3 màu trên |
| Tốt / xấu | xanh lá / đỏ |
| Khác, không rõ | xám |

- Bỏ xanh dương, xanh ngọc, vàng, đỏ cam. Màu Tag đang lưu trong DB được quy về bảng màu khi hiện.

## Không làm
- Không đổi màu logo WhatsApp / Instagram, huy hiệu hạng 1–3, trang khách đánh giá, ảnh voucher, hình thời tiết.
- Không đổi DB.

## Impact
- `app/globals.css`, `components/common/{antd-provider,stat-card}.tsx`, `components/reports/*`, `components/customers/*`, `lib/chart-colors.ts`, `types/leave.ts`, `lib/assistant-knowledge.ts`.
