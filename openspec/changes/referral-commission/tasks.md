# Tasks: referral-commission

## 0. Chốt với sếp (trước khi code)
- [ ] 0.1 Tỷ lệ hoa hồng (tạm 5% tiền thực thu) — hay số tiền cố định / tỷ lệ riêng từng người?
- [ ] 0.2 Phạm vi: mọi thẻ toàn thời gian (tạm) hay chỉ thẻ đầu / N tháng đầu?
- [ ] 0.3 Tính theo tiền đã thu (tạm) hay chỉ khi thẻ trả đủ?

## 1. Database
- [ ] 1.1 Migration `20261202180000_referral_commission.sql` (idempotent, chạy sau `20261202160000_upsell_sales_split.sql`):
  bảng `referrers` (id, full_name, phone unique, note, created_by, created_at, updated_at + trigger `set_updated_at`);
  cột `customers.referrer_id` (FK restrict) + partial index;
  bảng `referral_payouts` (id, referrer_id FK restrict, amount > 0, paid_at default now(), note, created_by default auth.uid(), created_at) + index;
  RLS + grant theo bảng quyền D6
- [ ] 1.2 Trigger `customers_referrer_guard` (before update of referrer_id): cũ khác null, đổi khác, khách có thẻ chưa huỷ, không phải admin → raise
- [ ] 1.3 RPC `referral_collected()` security definer, `search_path = ''`, kiểm `has_permission('referrals.view')`; công thức khớp `cardMoney().collected` (comment chéo)
- [ ] 1.4 Chạy migration trên Supabase

## 2. Backend
- [ ] 2.1 `lib/permissions.ts`: module `referrals: ["view", "edit"]`
- [ ] 2.2 `types/referral.ts` (`Referrer`, `ReferralPayout`, `ReferralCollected`); `types/customer.ts` thêm `referrer_id`
- [ ] 2.3 `lib/referrals.ts`: `REFERRAL_RATE`, `referralRows()` + `lib/referrals.test.ts` (nhiều lần thu, hoàn → còn phải trả âm, người không có khách)
- [ ] 2.4 `lib/cards.ts`: comment ở `cardMoney` nhắc sửa cùng RPC `referral_collected`
- [ ] 2.5 `app/(app)/customers/actions.ts`: `createCustomer` / `updateCustomer` ghi `referrer_id`; action `createReferrer({ full_name, phone })` (`customers.edit` hoặc `referrals.edit`, normalize + validate SĐT, trùng SĐT → trả người cũ)
- [ ] 2.6 `app/(app)/referrals/actions.ts`: `updateReferrer`, `deleteReferrer`, `addReferralPayout`, `deleteReferralPayout` (lỗi FK → thông báo dễ hiểu qua `normalizeError`)
- [ ] 2.7 Kiểm lead form (`app/lead-form/actions.ts`) không ghi đè `referrer_id`

## 3. Frontend (dùng skill ui-ux-pro-max)
- [ ] 3.1 `CustomerDialog`: ô Người giới thiệu (Select tìm tên/SĐT + "+ Thêm người giới thiệu" → Modal); trang Khách hàng + Khách tiềm năng truyền `referrers`, `CUSTOMER_LIST_FIELDS` thêm `referrer_id`
- [ ] 3.2 Trang `app/(app)/referrals/page.tsx` + `components/referrals/referrals-view.tsx` (bảng + hàng tổng + tìm kiếm)
- [ ] 3.3 `components/referrals/referrer-drawer.tsx` (3 số tổng, sửa thông tin, khách được giới thiệu, chi hoa hồng)
- [ ] 3.4 Menu "Người giới thiệu" (icon `Handshake`) ở `app-shell.tsx`, i18n `messages/{vi,en}.json` (namespace `referrals` + `nav.referrals` + nhãn quyền)

## 4. Kiểm chứng
- [ ] 4.1 tsc + eslint + `node --test lib/referrals.test.ts`
- [ ] 4.2 Xem trên trình duyệt: gắn người giới thiệu, tạo thẻ + thu tiền, số ở `/referrals` khớp drawer thẻ, ghi chi, Sales đổi người của khách đã mua bị chặn
- [ ] 4.3 Rà ponytail trước khi chốt
