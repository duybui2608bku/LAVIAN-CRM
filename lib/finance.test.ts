import assert from "node:assert/strict";
import { test } from "node:test";

import { buildFinance, type FinanceCard, type FinanceTour } from "./finance.ts";
import { buildSalesReport, type SalesCard } from "./sales-report.ts";

const at = (day: string) => `${day}T03:00:00Z`;
const card = (c: Partial<FinanceCard> = {}): FinanceCard => ({
  customer_id: "k", created_at: at("2026-12-28"), deposit_used: 0, voucher_amount: 0, refund_amount: null, refunded_at: null, refund_method: null,
  items: [{ price: 5_000_000, refund_amount: null }], payments: [], seller: { id: "s1" }, appointment: null, customer: { referrer_id: null, deleted_at: null }, ...c,
});
const pay = (amount: number, day: string, method = "card") => ({ amount, paid_at: at(day), method });
const deposit = (amount: number, day: string, customer_id = "k") => ({ customer_id, amount, received_at: at(day) });
const tour = (t: Partial<FinanceTour> = {}): FinanceTour => ({ tour_date: "2026-12-28", technician_id: "m", service_detail: "new", bill_amount: 5_000_000, ...t });
const PERIOD = { from: "2026-12-27", to: "2027-01-02", prev: { from: "2026-12-20", to: "2026-12-26" }, today: "2027-01-02" };
const build = (o: Partial<Parameters<typeof buildFinance>[0]> = {}) =>
  buildFinance({ ...PERIOD, cards: [], deposits: [], depositors: [], tours: [], ads: new Map(), ...o });
const method = (d: ReturnType<typeof build>, key: string) => d.methods.find((m) => m.method === key)!;

test("cọc trước, trả thẻ sau, còn nợ: mỗi khoản 1 lần, đúng phương thức", () => {
  const d = build({
    cards: [card({ deposit_used: 500_000, voucher_amount: 500_000, payments: [pay(2_000_000, "2026-12-28"), pay(1_000_000, "2026-12-30", "cash")] })],
    deposits: [deposit(500_000, "2026-12-25")],
    depositors: [{ id: "k", deposit_amount: 500_000 }, { id: "k2", deposit_amount: 300_000 }],
  });
  assert.deepEqual([d.cur.value, d.cur.paid, d.cur.collected, d.prev.collected], [4_500_000, 3_500_000, 3_000_000, 500_000]);
  assert.deepEqual([method(d, "card").net, method(d, "cash").net, method(d, "bank").net, method(d, "deposit").net], [2_000_000, 1_000_000, 0, 0]);
  assert.deepEqual(d.now, { due: 1_000_000, dueCards: 1, heldDeposit: 300_000 });
});

test("hoàn tiền: trừ ở phương thức đã hoàn, vào ngày hoàn", () => {
  const d = build({ cards: [card({ payments: [pay(5_000_000, "2026-12-28")], refund_amount: 4_000_000, refunded_at: at("2026-12-29"), refund_method: "bank" })] });
  assert.deepEqual(method(d, "card"), { method: "card", count: 1, received: 5_000_000, refunded: 0, net: 5_000_000 });
  assert.deepEqual(method(d, "bank"), { method: "bank", count: 0, received: 0, refunded: 4_000_000, net: -4_000_000 });
  assert.deepEqual([d.cur.value, d.cur.paid, d.cur.collected, d.now.due], [1_000_000, 1_000_000, 1_000_000, 0]);
  assert.equal(d.days.find((x) => x.date === "2026-12-29")?.collected, -4_000_000);
});

test("tổng phương thức = tổng ngày = Thực thu; ngày tính theo giờ UTC+7", () => {
  const d = build({
    cards: [
      card({ payments: [{ amount: 700_000, paid_at: "2026-12-26T17:00:00Z", method: "bank" }, { amount: 900_000, paid_at: "2027-01-02T17:00:00Z", method: "bank" }] }),
      card({ customer_id: "b", payments: [pay(5_000_000, "2026-12-31")], refund_amount: 1_000_000, refunded_at: at("2027-01-01"), refund_method: "cash" }),
    ],
    deposits: [deposit(400_000, "2027-01-02"), deposit(-100_000, "2027-01-02")],
    ads: new Map([["2026-12-26", 9], ["2026-12-27", 1_000_000], ["2027-01-02", 500_000]]),
  });
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  assert.equal(d.cur.collected, 700_000 + 5_000_000 - 1_000_000 + 300_000);
  assert.equal(sum(d.methods.map((m) => m.net)), d.cur.collected);
  assert.equal(sum(d.methods.map((m) => m.received - m.refunded)), d.cur.collected);
  assert.equal(sum(d.days.map((x) => x.collected)), d.cur.collected);
  assert.equal(sum(d.days.map((x) => x.card + x.bank + x.cash + x.deposit - x.refund)), d.cur.collected);
  assert.equal(sum(d.days.map((x) => x.value)), d.cur.value);
  assert.deepEqual([d.cur.ads, d.prev.ads, sum(d.days.map((x) => x.ads!))], [1_500_000, 9, 1_500_000]);
  assert.equal(d.days.length, 7);
  assert.equal(method(d, "deposit").count, 1);
});

test("chi phí: công Master, hoa hồng Sales, giới thiệu; còn lại = Thực thu - quảng cáo - công", () => {
  const d = build({
    cards: [card({ payments: [pay(5_000_000, "2026-12-28")], customer: { referrer_id: "r", deleted_at: null } }),
      card({ customer_id: "x", payments: [pay(5_000_000, "2026-12-28")], customer: { referrer_id: "r", deleted_at: at("2026-12-29") } })],
    tours: [tour(), tour({ service_detail: "retouch" }), tour({ service_detail: "laser" }), tour({ technician_id: null }), tour({ tour_date: "2026-12-26" })],
    ads: new Map([["2026-12-28", 1_000_000]]),
  });
  assert.deepEqual([d.cur.master, d.cur.sales, d.cur.referral, d.cur.pay], [500_000, 50_000, 250_000, 800_000]);
  assert.equal(d.cur.rest, 10_000_000 - 1_000_000 - 800_000);
  assert.equal(d.prev.master, 350_000);
});

test("tour ngày sau hôm nay chưa tính công", () => {
  assert.equal(build({ today: "2026-12-30", tours: [tour({ tour_date: "2026-12-31" })] }).cur.master, 0);
});

test("Facebook lỗi: quảng cáo và còn lại để trống, không coi là 0", () => {
  const d = build({ cards: [card({ payments: [pay(5_000_000, "2026-12-28")] })], ads: null });
  assert.deepEqual([d.cur.ads, d.cur.rest, d.cur.collected, d.days[0].ads], [null, null, 5_000_000, null]);
});

test("phương thức lạ → báo lỗi, không bỏ sót tiền", () => {
  assert.throws(() => build({ cards: [card({ payments: [pay(1, "2026-12-28", "qris")] })] }), /qris/);
});

test("khớp Báo cáo Sales cùng kỳ", () => {
  const cards = [
    card({ deposit_used: 100_000, payments: [pay(1_234_567, "2026-12-28"), pay(7_777, "2026-12-24", "bank")] }),
    card({ customer_id: "b", created_at: at("2026-12-22"), seller: { id: "s2" }, payments: [pay(3_333_333, "2026-12-29", "cash")] }),
    card({ customer_id: "c", seller: null, payments: [pay(5_000_000, "2026-12-30")], refund_amount: 2_000_000, refunded_at: at("2027-01-01"), refund_method: "card" }),
  ];
  const deposits = [deposit(100_000, "2026-12-21")];
  const f = build({ cards, deposits });
  const s = buildSalesReport({
    ...PERIOD, deposits, visits: [], staff: [], only: null,
    cards: cards.map((c, i) => ({ ...c, id: String(i), code: "", items: c.items.map((x) => ({ ...x, is_upsale: false, created_at: c.created_at })) }) as unknown as SalesCard),
  });
  for (const [mine, theirs] of [[f.cur, s.cur], [f.prev, s.prev]] as const)
    assert.deepEqual([mine.value, mine.paid, mine.collected, mine.sales], [theirs.value, theirs.paid, theirs.collected, theirs.commission]);
  assert.deepEqual([f.now.due, f.now.dueCards], [s.cur.due, s.cur.dueCards]);
});
