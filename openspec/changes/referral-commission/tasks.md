# Tasks: referral-commission

## 0. Chốt với sếp (2026-12-02)
- [x] 0.1 Tỷ lệ: tạm 5% tiền thực thu
- [x] 0.2 Phạm vi: mọi thẻ, toàn thời gian
- [x] 0.3 Tính theo tiền đã thu

## 1. Database
- [x] 1.1 Migration `20261202180000_referral_commission.sql` (idempotent, chạy sau `20261202160000_upsell_sales_split.sql`):
  bảng `referrers` (id, full_name, phone unique, note, created_by, created_at, updated_at + trigger `set_updated_at`);
  cột `customers.referrer_id` (FK restrict) + partial index;
  bảng `referral_payouts` (id, referrer_id FK restrict, amount > 0, paid_at default now(), note, created_by default auth.uid(), created_at) + index;
  RLS + grant theo bảng quyền D6
- [x] 1.2 Trigger `customers_referrer_guard` (before update of referrer_id): cũ khác null, đổi khác, khách có thẻ chưa huỷ, không phải admin → raise
- [x] 1.3 RPC `referral_collected()` security definer, `search_path = ''`, kiểm `has_permission('referrals.view')`; công thức khớp `cardMoney().collected` (comment chéo)
- [x] 1.4 Chạy migration trên Supabase Lavian (2026-12-02, qua Supabase MCP) — test rollback: Sales thêm lần đầu được, đổi / gỡ bị `referrer_locked`, admin đổi được, SĐT trùng 23505, xoá người còn khách 23503, Sales gọi RPC = 0 dòng, thu 1000 → 1000, hoàn 400 → 600

## 2. Backend
- [x] 2.1 `lib/permissions.ts`: module `referrals: ["view", "edit"]`
- [x] 2.2 `types/referral.ts` (`Referrer`, `ReferralPayout`, `ReferralCollected`); `types/customer.ts` thêm `referrer_id`
- [x] 2.3 `lib/referrals.ts`: `REFERRAL_RATE`, `referralRows()` + `lib/referrals.test.ts` (nhiều lần thu, hoàn → còn phải trả âm, người không có khách)
- [x] 2.4 `lib/cards.ts`: comment ở `cardMoney` nhắc sửa cùng RPC `referral_collected`
- [x] 2.5 `app/(app)/customers/actions.ts`: `createCustomer` / `updateCustomer` ghi `referrer_id`; (`createReferrer` đặt ở `referrals/actions.ts`)
- [x] 2.6 `app/(app)/referrals/actions.ts`: `updateReferrer`, `deleteReferrer`, `addReferralPayout`, `deleteReferralPayout` (lỗi FK → thông báo dễ hiểu qua `normalizeError`)
- [x] 2.7 Kiểm lead form (`app/lead-form/actions.ts`) không ghi đè `referrer_id`

## 3. Frontend (dùng skill ui-ux-pro-max)
- [x] 3.1 `CustomerDialog`: ô Người giới thiệu (`ReferrerSelect` tự nạp danh sách qua React Query + "+ Thêm người giới thiệu" → Modal); `CUSTOMER_LIST_FIELDS` thêm `referrer_id`
- [x] 3.2 Trang `app/(app)/referrals/page.tsx` + `components/referrals/referrals-view.tsx` (4 thẻ số tổng thay hàng tổng + tìm kiếm)
- [x] 3.3 Drawer người giới thiệu (cùng file `referrals-view.tsx`) (3 số tổng, sửa thông tin, khách được giới thiệu, chi hoa hồng)
- [x] 3.4 Menu "Người giới thiệu" (icon `Handshake`) ở `app-shell.tsx`, i18n `messages/{vi,en}.json` (namespace `referrals` + `nav.referrals` + nhãn quyền)

## 4. Kiểm chứng
- [x] 4.1 tsc + eslint + `node --test lib/referrals.test.ts`
- [ ] 4.2 (BỎ QUA theo yêu cầu 2026-12-02 — chưa xem) Xem trên trình duyệt: gắn người giới thiệu, tạo thẻ + thu tiền, số ở `/referrals` khớp drawer thẻ, ghi chi, Sales đổi người của khách đã mua bị chặn
- [x] 4.3 Rà ponytail trước khi chốt
