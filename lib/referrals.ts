import type { ReferralPayout, ReferredCustomer, Referrer } from "@/types/referral";
import { groupBy } from "./group-by.ts";

/** Hoa hồng người giới thiệu (sếp chốt 2026-12-02) = 5% tiền thực thu mọi thẻ của khách được giới thiệu. */
// ponytail: 1 tỷ lệ chung — thêm cột referrers.rate khi sếp muốn tỷ lệ riêng từng người.
export const REFERRAL_RATE = 0.05;

export type ReferralRow = Referrer & {
  customers: number; // số khách đã giới thiệu
  buyers: number; // số khách có thẻ
  collected: number;
  commission: number;
  paid: number;
  owed: number; // âm = đã chi dư (hoàn tiền sau khi chi)
};

/** Mỗi người giới thiệu 1 dòng, cộng dồn toàn thời gian: hoa hồng − đã chi = còn phải trả. */
export function referralRows(referrers: Referrer[], customers: ReferredCustomer[], payouts: ReferralPayout[]): ReferralRow[] {
  const customersOf = groupBy(customers, (c) => c.referrer_id);
  const payoutsOf = groupBy(payouts, (p) => p.referrer_id);
  return referrers.map((r) => {
    const mine = customersOf.get(r.id) ?? [];
    const collected = mine.reduce((s, c) => s + c.collected, 0);
    const commission = Math.round(collected * REFERRAL_RATE);
    const paid = (payoutsOf.get(r.id) ?? []).reduce((s, p) => s + p.amount, 0);
    return { ...r, customers: mine.length, buyers: mine.filter((c) => c.cards > 0).length, collected, commission, paid, owed: commission - paid };
  });
}
