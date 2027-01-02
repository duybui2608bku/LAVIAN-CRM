/**
 * Tiền theo ngày nhận (định nghĩa Thực thu ở lib/kpi.ts) — hàm thuần, có test.
 *  - `cardCash`     = tiền ở thẻ: cọc trừ vào thẻ (ngày bán thẻ) + khoản thu − hoàn. Nền tính HOA HỒNG, không đổi khi đổi Thực thu.
 *  - `receivedCash` = Thực thu: như trên nhưng cọc lấy từ sổ `customer_deposits` theo ngày nhận, nên mỗi khoản cọc chỉ tính 1 lần.
 */
import { groupBy } from "./group-by.ts";
import { dayInRange } from "./kpi.ts";

type CashCard = {
  customer_id: string;
  created_at: string;
  cancelled_at?: string | null;
  deposit_used: number;
  refund_amount: number | null;
  refunded_at: string | null;
  refund_method?: string | null;
  payments: { amount: number; paid_at: string; method?: string }[];
};
/** 1 dòng sổ cọc `customer_deposits`; âm = sửa giảm cọc. */
export type Deposit = { customer_id: string; amount: number; received_at: string };
/** `method` = phương thức thu / hoàn; cọc không có (sổ cọc không ghi). */
export type CashEntry = { at: string; amount: number; kind: "deposit" | "payment" | "refund"; method?: string | null };

/** Tiền ở các thẻ chưa huỷ. */
export const cardCash = <C extends CashCard>(cards: readonly C[]): (CashEntry & { customer_id: string; card: C | null })[] =>
  cards.filter((c) => !c.cancelled_at).flatMap((card) => {
    const of = { customer_id: card.customer_id, card };
    return [
      ...(card.deposit_used ? [{ ...of, kind: "deposit" as const, at: card.created_at, amount: card.deposit_used }] : []),
      ...card.payments.map((p) => ({ ...of, kind: "payment" as const, at: p.paid_at, amount: p.amount, method: p.method })),
      ...(card.refund_amount && card.refunded_at ? [{ ...of, kind: "refund" as const, at: card.refunded_at, amount: -card.refund_amount, method: card.refund_method }] : []),
    ];
  });

/** Thẻ nhận tiền cọc của khách = thẻ chưa huỷ đầu tiên có trừ cọc; cọc chưa trừ vào đâu → null. */
export const depositCard = <C extends Pick<CashCard, "created_at" | "cancelled_at" | "deposit_used">>(cards: readonly C[]): C | null =>
  cards.filter((c) => !c.cancelled_at && c.deposit_used > 0).sort((a, b) => a.created_at.localeCompare(b.created_at))[0] ?? null;

/** Thực thu từ tiền ở thẻ + sổ cọc. `deposits` null = chưa chạy migration sổ cọc → cọc vẫn tính vào ngày bán thẻ. */
export const receivedCash = <E extends CashEntry>(card: readonly E[], deposits: readonly E[] | null): E[] =>
  deposits ? [...card.filter((e) => e.kind !== "deposit"), ...deposits] : [...card];

/** Thực thu của danh sách thẻ (đủ mọi thẻ của các khách đó) + sổ cọc. */
export function cashOf<C extends CashCard>(cards: readonly C[], deposits: readonly Deposit[] | null) {
  const byCustomer = groupBy(cards, (c) => c.customer_id);
  return receivedCash(cardCash(cards), deposits && deposits.map((d) => ({
    customer_id: d.customer_id, card: depositCard(byCustomer.get(d.customer_id) ?? []), kind: "deposit" as const, at: d.received_at, amount: d.amount,
  })));
}

/** Tổng tiền trong kỳ [from, to] (ngày VN); cả hai trống = mọi ngày. */
export const sumCash = (entries: readonly CashEntry[], from: string, to: string) =>
  entries.reduce((s, e) => (dayInRange(e.at, from, to) ? s + e.amount : s), 0);
