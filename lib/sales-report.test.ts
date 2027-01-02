import assert from "node:assert/strict";
import { test } from "node:test";

import type { Deposit } from "./cash.ts";
import { salesReportScope } from "./permissions.ts";
import { buildSalesReport, cardSeller, type SalesCard, type SalesVisit } from "./sales-report.ts";

const an = { id: "an", user_name: "An", avatar_url: null };
const binh = { id: "binh", user_name: "Bình", avatar_url: null };
const boss = { id: "boss", user_name: "Sếp", avatar_url: null };

const card = (c: Partial<SalesCard> & { id: string }): SalesCard => ({
  code: c.id, customer_id: c.id, created_at: "2026-12-05T03:00:00Z", deposit_used: 0, voucher_amount: 0, refund_amount: null, refunded_at: null,
  seller: boss, appointment: { sales: an },
  items: [{ price: 5_000_000, refund_amount: null, is_upsale: false, created_at: "2026-12-05T03:00:00Z" }], payments: [], ...c,
});
let n = 0;
/** Mỗi lịch 1 khách khác nhau, có cọc nên mặc định không bị tính là không mua. */
const visit = (v: Partial<SalesVisit> = {}): SalesVisit => ({ customer_id: `v${n++}`, customer: { deposit_amount: 1 }, scheduled_at: "2026-12-05T03:00:00Z", visit_status: "done", sales: an, ...v });
const run = (cards: SalesCard[], visits: SalesVisit[] = [], only: string | null = null, deposits: Deposit[] | null = null) => buildSalesReport({
  from: "2026-12-01", to: "2026-12-31", prev: { from: "2026-10-31", to: "2026-11-30" }, today: "2026-12-17", cards, deposits, visits, staff: [an, binh], only,
});

test("cardSeller: Sales trên lịch, thiếu thì người tạo thẻ", () => {
  assert.equal(cardSeller({ seller: boss, appointment: { sales: an } }), an);
  assert.equal(cardSeller({ seller: boss, appointment: { sales: null } }), boss);
  assert.equal(cardSeller({ seller: boss, appointment: null }), boss);
  assert.equal(cardSeller({ seller: null, appointment: null }), null);
});

test("thẻ quản trị viên tạo hộ tính cho Sales trên lịch: giá trị, đã thu, hoa hồng, công nợ", () => {
  const r = run([card({ id: "a", deposit_used: 1_000_000, voucher_amount: 500_000, payments: [{ amount: 2_000_000, paid_at: "2026-12-06T03:00:00Z" }] })]);
  const row = r.sellers.find((s) => s.id === "an")!;
  assert.equal(row.value, 4_500_000);
  assert.equal(row.collected, 3_000_000);
  assert.equal(row.commission, 15_000);
  assert.equal(row.due, 1_500_000);
  assert.deepEqual([row.vouchers, row.discount], [1, 500_000]);
  assert.equal(r.sellers.some((s) => s.id === "boss"), false);
  assert.equal(r.sellers.some((s) => s.id === "binh"), true); // đang làm, chưa bán → vẫn có dòng
});

test("thẻ tháng trước: trả nốt, bán thêm, hoàn trong kỳ chỉ vào đúng cột của kỳ", () => {
  const old = "2026-11-10T03:00:00Z";
  const r = run([
    card({ id: "a", created_at: old, payments: [{ amount: 4_000_000, paid_at: old }, { amount: 1_000_000, paid_at: "2026-12-02T03:00:00Z" }],
      items: [{ price: 5_000_000, refund_amount: null, is_upsale: false, created_at: old },
        { price: 1_500_000, refund_amount: null, is_upsale: true, created_at: "2026-12-02T03:00:00Z" },
        { price: 500_000, refund_amount: null, is_upsale: true, created_at: "2026-12-03T03:00:00Z" }] }),
    card({ id: "b", created_at: old, payments: [{ amount: 5_000_000, paid_at: old }], refund_amount: 2_000_000, refunded_at: "2026-12-03T03:00:00Z" }),
  ]);
  assert.deepEqual([r.cur.cards, r.cur.value], [0, 0]);
  assert.deepEqual([r.cur.upsale, r.cur.upsaleCards, r.prev.upsaleCards], [2_000_000, 1, 0]);
  assert.equal(r.cur.collected, 1_000_000 - 2_000_000);
  assert.deepEqual([r.prev.cards, r.prev.collected], [2, 9_000_000]);
  // Công nợ không theo kỳ; thẻ đã hoàn không còn nợ.
  assert.deepEqual([r.cur.due, r.cur.dueCards], [2_000_000, 1]);
});

test("khách đến: chỉ lịch đã đến có ngày hẹn trong kỳ", () => {
  const r = run([], [visit(), visit({ scheduled_at: "2026-11-20T03:00:00Z" }), visit({ visit_status: "waiting" })]);
  assert.deepEqual([r.cur.arrived, r.prev.arrived], [1, 1]);
});

test("khách mua: mỗi khách đếm 1 lần, dòng Tổng không đếm trùng khách mua của 2 Sales", () => {
  const r = run([card({ id: "a", customer_id: "k1" }), card({ id: "b", customer_id: "k1" }),
    card({ id: "c", customer_id: "k1", appointment: { sales: binh } }), card({ id: "d", customer_id: "k2" }),
    card({ id: "e", customer_id: "k3", created_at: "2026-11-10T03:00:00Z" })]);
  assert.deepEqual(r.sellers.map((s) => [s.id, s.cards, s.buyers]), [["an", 3, 2], ["binh", 1, 1]]);
  assert.deepEqual([r.cur.cards, r.cur.buyers, r.prev.buyers], [4, 2, 1]);
});

test("không mua: vẫn là khách đến, đếm theo lý do trong kỳ, đúng người", () => {
  const no = (no_purchase_reason: string, v: Partial<SalesVisit> = {}) => visit({ visit_status: "no_purchase", no_purchase_reason, ...v });
  const visits = [visit(), no("fear"), no("price"), no("price", { sales: binh }), no("price", { scheduled_at: "2026-11-20T03:00:00Z" })];
  const r = run([], visits);
  assert.deepEqual([r.cur.arrived, r.cur.noPurchase, r.prev.noPurchase], [4, 3, 1]);
  assert.deepEqual(r.reasons, [{ reason: "price", n: 2 }, { reason: "fear", n: 1 }]);
  assert.deepEqual(run([], visits, "binh").reasons, [{ reason: "price", n: 1 }]);
});

test("không mua: có hẹn mà chưa có thẻ, trừ khách có cọc, lịch hôm nay / hôm qua, khách còn hẹn sau", () => {
  const w = (customer_id: string, v: Partial<SalesVisit> = {}) => visit({ customer_id, customer: { deposit_amount: 0 }, visit_status: "waiting", sales: null, ...v });
  const r = buildSalesReport({
    from: "2026-12-01", to: "2026-12-17", prev: { from: "2026-11-14", to: "2026-11-30" }, today: "2026-12-17", staff: [an], only: null, deposits: null,
    cards: [card({ id: "c", customer_id: "mua" })], oldBuyers: new Set(["mua-sheet"]),
    visits: [
      visit({ customer_id: "mua" }), w("mua", { scheduled_at: "2026-12-10T03:00:00Z" }), w("mua-sheet"),
      w("chua-den"), w("da-den", { visit_status: "arrived", sales: an }),
      w("coc", { customer: { deposit_amount: 500_000 } }),
      w("hai-ngay-truoc", { scheduled_at: "2026-12-15T03:00:00Z" }), w("hom-qua", { scheduled_at: "2026-12-16T03:00:00Z" }),
      w("huy", { visit_status: "cancelled" }), w("doi", { visit_status: "rescheduled" }),
      w("hai-lich"), w("hai-lich", { scheduled_at: "2026-12-08T03:00:00Z" }),
      w("con-hen"), w("con-hen", { scheduled_at: "2026-12-20T03:00:00Z" }),
    ],
  });
  // chua-den, da-den, hai-ngay-truoc, hai-lich
  assert.deepEqual([r.cur.noPurchase, r.cur.arrived, r.cur.expected, r.cur.cards], [4, 2, 5, 1]);
  assert.deepEqual(r.reasons, [{ reason: "none", n: 4 }]);
  assert.deepEqual(r.sellers.map((s) => [s.id, s.noPurchase, s.expected]), [["an", 1, 2], [null, 3, 3]]);
});

test("sổ cọc đổi Thực thu, không đổi hoa hồng: cọc tháng trước, cọc chưa mua thẻ", () => {
  const cards = [card({ id: "a", deposit_used: 1_000_000, payments: [{ amount: 2_000_000, paid_at: "2026-12-06T03:00:00Z" }] })];
  const deposits = [
    { customer_id: "a", amount: 1_000_000, received_at: "2026-11-20T03:00:00Z" },
    { customer_id: "chi-coc", amount: 300_000, received_at: "2026-12-07T03:00:00Z" },
  ];
  const before = run(cards), after = run(cards, [], null, deposits);
  assert.deepEqual([before.cur.collected, before.cur.commission], [3_000_000, 15_000]);
  assert.deepEqual([after.cur.collected, after.prev.collected, after.cur.commission, after.prev.commission], [2_300_000, 1_000_000, 15_000, 0]);
  assert.deepEqual([after.cur.value, after.cur.paid, after.cur.debt], [5_000_000, 3_000_000, 2_000_000]);
  assert.deepEqual(after.sellers.filter((s) => s.collected).map((s) => [s.id, s.collected]), [["an", 2_000_000], [null, 300_000]]);
  assert.equal(run(cards, [], "an", deposits).cur.collected, 2_000_000); // Sales không thấy cọc chưa gán
});

test("Sales chỉ nhận số của mình", () => {
  const r = run(
    [card({ id: "a" }), card({ id: "b", appointment: { sales: binh } })],
    [visit(), visit({ sales: binh })], "an");
  assert.deepEqual(r.sellers.map((s) => s.id), ["an"]);
  assert.deepEqual([r.cur.cards, r.cur.arrived, r.cur.dueCards], [1, 1, 1]);
});

test("salesReportScope", () => {
  assert.equal(salesReportScope({ role: "admin", department: "telesales_leader" }), "team");
  assert.equal(salesReportScope({ role: "user", department: "sales_leader" }), "team");
  assert.equal(salesReportScope({ role: "user", department: "sales" }), "own");
  assert.equal(salesReportScope({ role: "user", department: "telesales_leader" }), null);
  assert.equal(salesReportScope(null), null);
});
