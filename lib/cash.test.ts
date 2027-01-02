import assert from "node:assert/strict";
import { test } from "node:test";

import { cardMoney, paidOf } from "./cards.ts";
import { cardCash, cashOf, sumCash } from "./cash.ts";

const at = (d: string) => `${d}T03:00:00Z`;
type Card = Parameters<typeof cashOf>[0][number] & Parameters<typeof cardMoney>[0];
const card = (c: Partial<Card> = {}): Card => ({
  customer_id: "k", created_at: at("2026-12-05"), cancelled_at: null, deposit_used: 0, refund_amount: null, refunded_at: null,
  items: [{ price: 5_000_000, refund_amount: null }], payments: [], ...c,
});
const deposit = (amount: number, day: string, customer_id = "k") => ({ customer_id, amount, received_at: at(day) });
const months = (cards: Card[], deposits: Parameters<typeof cashOf>[1]) => {
  const cash = cashOf(cards, deposits);
  return [sumCash(cash, "2026-11-01", "2026-11-30"), sumCash(cash, "2026-12-01", "2026-12-31"), sumCash(cash, "", "")];
};

test("khách chỉ cọc, chưa mua thẻ: tính vào ngày nhận cọc", () => {
  assert.deepEqual(months([], [deposit(500_000, "2026-11-30")]), [500_000, 0, 500_000]);
});

test("cọc rồi trừ vào thẻ: tính 1 lần ở ngày nhận, không tính lại ngày bán thẻ", () => {
  const sold = card({ deposit_used: 500_000, payments: [{ amount: 2_000_000, paid_at: at("2026-12-05") }] });
  assert.deepEqual(months([sold], [deposit(500_000, "2026-11-30")]), [500_000, 2_000_000, 2_500_000]);
  const m = cardMoney(sold);
  assert.deepEqual([m.value, paidOf(m), m.due], [5_000_000, 2_500_000, 2_500_000]);
});

test("trả nợ ở kỳ sau: vào Thực thu của ngày trả", () => {
  const old = card({ created_at: at("2026-11-10"), payments: [{ amount: 4_000_000, paid_at: at("2026-11-10") }, { amount: 1_000_000, paid_at: at("2026-12-20") }] });
  assert.deepEqual(months([old], []), [4_000_000, 1_000_000, 5_000_000]);
});

test("hoàn tiền trừ vào ngày hoàn; hoàn hết thì còn 0", () => {
  const refunded = card({ created_at: at("2026-11-10"), deposit_used: 500_000, payments: [{ amount: 4_500_000, paid_at: at("2026-11-10") }], refund_amount: 5_000_000, refunded_at: at("2026-12-02") });
  assert.deepEqual(months([refunded], [deposit(500_000, "2026-11-01")]), [5_000_000, -5_000_000, 0]);
});

test("thẻ huỷ: cọc vẫn tính 1 lần, kể cả khi trừ sang thẻ khác; khoản thu của thẻ huỷ không tính", () => {
  const cards = [
    card({ cancelled_at: at("2026-12-06"), deposit_used: 500_000, payments: [{ amount: 100_000, paid_at: at("2026-12-05") }] }),
    card({ created_at: at("2026-12-07"), deposit_used: 500_000 }),
  ];
  assert.deepEqual(months(cards, [deposit(500_000, "2026-11-30")]), [500_000, 0, 500_000]);
  assert.equal(cashOf(cards, [deposit(500_000, "2026-11-30")])[0].card, cards[1]); // cọc thuộc thẻ còn hiệu lực
});

test("giảm cọc: dòng âm ở ngày sửa", () => {
  assert.deepEqual(months([], [deposit(500_000, "2026-11-30"), deposit(-200_000, "2026-12-01")]), [500_000, -200_000, 300_000]);
});

test("chưa chạy migration sổ cọc: cọc tính vào ngày bán thẻ, bằng tiền tính hoa hồng", () => {
  const cards = [card({ deposit_used: 500_000, payments: [{ amount: 1_000_000, paid_at: at("2026-12-09") }] })];
  assert.deepEqual(months(cards, null), [0, 1_500_000, 1_500_000]);
  assert.deepEqual(cashOf(cards, null), cardCash(cards));
});
