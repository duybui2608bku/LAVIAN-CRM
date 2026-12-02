import assert from "node:assert/strict";
import { test } from "node:test";

import { referralRows } from "./referrals.ts";

const person = (id: string) => ({ id, full_name: id, phone: "0812", note: "", created_at: "" });
const customer = (referrer_id: string, collected: number, cards = 1) =>
  ({ customer_id: `${referrer_id}-${collected}`, referrer_id, full_name: "", phone: "", stage: "purchase", cards, collected });
const payout = (referrer_id: string, amount: number) =>
  ({ id: `${referrer_id}-${amount}`, referrer_id, amount, note: "", paid_at: "", created_by: null });

test("referralRows: 5% tiền thực thu, trừ đã chi, đếm khách đã mua", () => {
  const [lan, hoa] = referralRows(
    [person("lan"), person("hoa")],
    // Lan: 1 khách thu 6tr, 1 khách chưa mua thẻ.
    [customer("lan", 6_000_000), customer("lan", 0, 0)],
    [payout("lan", 100_000)],
  );
  assert.deepEqual(
    { customers: lan.customers, buyers: lan.buyers, collected: lan.collected, commission: lan.commission, paid: lan.paid, owed: lan.owed },
    { customers: 2, buyers: 1, collected: 6_000_000, commission: 300_000, paid: 100_000, owed: 200_000 },
  );
  // Người chưa có khách: toàn 0.
  assert.equal(hoa.customers, 0);
  assert.equal(hoa.owed, 0);
});

test("referralRows: hoàn tiền sau khi đã chi → còn phải trả âm", () => {
  const [lan] = referralRows([person("lan")], [customer("lan", 5_000_000)], [payout("lan", 300_000)]);
  assert.equal(lan.commission, 250_000);
  assert.equal(lan.owed, -50_000);
});
