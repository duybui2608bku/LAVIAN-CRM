## Why

Sếp muốn trả **hoa hồng cho người giới thiệu khách** (ref). Hiện CRM không có chỗ nào ghi "khách này do ai giới thiệu", nên không tính được ai được bao nhiêu, đã chi chưa.

Người giới thiệu chỉ cần **Tên + SĐT** (có thể là khách cũ, bạn bè, KOL… — không bắt buộc là khách của spa).

## Gắn người giới thiệu vào đâu? → vào **Khách hàng**

| Chỗ gắn | Đánh giá |
|---|---|
| **Khách hàng** (`customers.referrer_id`) ✅ | "Khách đến từ ai" là thuộc tính của khách (giống Nguồn). Gắn 1 lần, **mọi thẻ liệu trình** của khách (mua lần đầu, mua thêm, upsale) tự quy về người giới thiệu — không phải nhập lại mỗi lần bán. |
| Thẻ liệu trình | Phải chọn lại mỗi lần bán thẻ, dễ quên → sót hoa hồng; 1 khách có thể bị gán 2 người khác nhau. |
| Lịch hẹn | Lịch hẹn không có tiền (tiền nằm ở thẻ) → vẫn phải lần sang thẻ. |
| Nguồn (`source`) | Nguồn đang là **kênh nhắn** (IG / WhatsApp) lấy từ SMAX — khách được giới thiệu vẫn nhắn qua IG/WA, không thay được. |

Tiền hoa hồng tính từ **tiền thực thu của thẻ** — cùng dòng tiền với Hoa hồng Sales 5% đã có, nên số khớp với Báo cáo.

## What Changes

- **DB (migration `20261202180000_referral_commission.sql`)**
  - Bảng `referrers` (tên, SĐT **unique**, ghi chú) — tách khỏi `customers` để không làm bẩn danh sách khách / phễu / KPI / Meta CAPI.
  - Cột `customers.referrer_id` (FK `referrers`, nullable). Trigger: khách **đã có thẻ** thì đổi / gỡ người giới thiệu chỉ admin (thêm lần đầu thì ai có `customers.edit` cũng được) — tránh dời hoa hồng đã chi sang người khác.
  - Bảng `referral_payouts` (lần chi hoa hồng: người giới thiệu, số tiền, ngày chi, ghi chú, người ghi) — chỉ thêm, xoá chỉ admin.
  - RPC `referral_collected()` (security definer, kiểm `referrals.view`): tiền thực thu theo từng khách được giới thiệu — người xem hoa hồng không cần quyền thẻ.
  - Quyền mới `referrals.view` / `referrals.edit`.
- **Drawer khách hàng** (trang Khách hàng + Khách tiềm năng): ô **Người giới thiệu** (tìm theo tên / SĐT) + nút "Thêm người giới thiệu" (Tên, SĐT) ngay trong ô.
- **Trang mới `/referrals` — Người giới thiệu** (quyền `referrals.view`): bảng mỗi người 1 dòng — số khách đã giới thiệu, số khách đã mua, tiền thực thu, **hoa hồng**, **đã chi**, **còn phải trả**. Drawer chi tiết: sửa tên/SĐT, danh sách khách được giới thiệu (tiền thực thu từng khách), lịch sử chi + **ghi chi hoa hồng** (`referrals.edit`).

## Mặc định tạm — cần sếp chốt

1. **Tỷ lệ**: tạm **5% tiền thực thu** (hằng số `REFERRAL_RATE`, đổi 1 chỗ). Sếp muốn % khác / số tiền cố định mỗi khách / mỗi người 1 tỷ lệ riêng?
2. **Phạm vi**: tạm tính **mọi thẻ của khách, không giới hạn thời gian**. Hay chỉ thẻ đầu tiên / trong N tháng đầu?
3. **Thời điểm**: tạm tính theo **tiền đã thu** (cọc trừ thẻ + các lần thu − hoàn). Hay chỉ khi thẻ đã trả đủ?
4. Lead form SMAX **không** có ô người giới thiệu (form công khai → không đưa danh sách tên + SĐT người giới thiệu ra ngoài). Telesales nhập ở drawer khách trong CRM.

## Impact

- Migration chạy **trước** khi deploy (trang khách select `referrer_id`).
- Mới: `lib/referrals{,.test}.ts`, `types/referral.ts`, `app/(app)/referrals/{page.tsx,actions.ts}`, `components/referrals/*`.
- Sửa: `lib/permissions.ts`, `components/layout/app-shell.tsx`, `app/(app)/customers/{actions.ts,customers-view.tsx}`, `app/(app)/customers/potential/page.tsx`, `components/customers/{customers-manager,potential-manager}.tsx`, `types/customer.ts`, `messages/{vi,en}.json`.
- Không đổi: Hoa hồng Sales, Báo cáo, lead form.
