import assert from "node:assert/strict";
import { test } from "node:test";

import type { CashEntry } from "./cash.ts";
import { reconcile, type Receipt } from "./reconcile.ts";

const pay = (day: string, method: string | null, amount: number, kind: CashEntry["kind"] = "payment"): CashEntry => ({ at: `${day}T05:00:00Z`, amount, kind, method });
const got = (day: string, method: Receipt["method"], received: number, fee = 0, pending = 0): Receipt => ({ day, method, received, fee, pending });
const range = { from: "2027-01-01", to: "2027-01-31" };
const D = "2027-01-05";

test("đúng số của bản demo", () => {
  const { rows, total } = reconcile({
    ...range,
    cash: [pay(D, "bank", 232_000_000), pay(D, "card", 105_000_000), pay(D, "cash", 35_000_000)],
    receipts: [got(D, "bank", 232_000_000), got(D, "card", 101_320_000, 1_680_000, 2_000_000), got(D, "cash", 34_750_000)],
  });
  assert.deepEqual(rows.map((r) => [r.method, r.expected, r.diff, r.status]), [
    ["bank", 232_000_000, 0, "match"], ["card", 101_320_000, 0, "match"], ["cash", 35_000_000, -250_000, "short"],
  ]);
  assert.deepEqual([total.ledger, total.pendingEnd, total.fee, total.expected, total.received, total.diff, total.status],
    [372_000_000, 2_000_000, 1_680_000, 368_320_000, 368_070_000, -250_000, "short"]);
});

test("tiền chờ kỳ trước về kỳ này: lấy chờ của lần nhập gần nhất trước kỳ", () => {
  const { rows } = reconcile({ ...range, cash: [], receipts: [got("2026-12-20", "card", 0, 0, 9), got("2026-12-30", "card", 0, 0, 500), got("2027-01-02", "card", 490, 10)] });
  const card = rows[1];
  assert.deepEqual([card.pendingStart, card.pendingEnd, card.expected, card.diff, card.status], [500, 0, 490, 0, "match"]);
});

test("không nhập trong kỳ: tiền chờ giữ nguyên, không tính là thiếu", () => {
  const { rows } = reconcile({ ...range, cash: [], receipts: [got("2026-12-30", "card", 0, 0, 500)] });
  assert.deepEqual([rows[1].pendingStart, rows[1].pendingEnd, rows[1].expected, rows[1].received, rows[1].status], [500, 500, 0, null, "match"]);
});

test("cọc vào Chuyển khoản, tiền hoàn trừ ở phương thức đã hoàn, bỏ ngày ngoài kỳ", () => {
  const { rows, ledger } = reconcile({
    ...range, receipts: [],
    cash: [pay(D, null, 100, "deposit"), pay(D, "bank", 50), pay(D, "cash", -30, "refund"), pay("2026-12-31", "cash", 7), pay("2027-02-01", "cash", 7)],
  });
  assert.deepEqual(rows.map((r) => r.ledger), [150, 0, -30]);
  assert.deepEqual(ledger, [{ day: D, bank: 150, card: 0, cash: -30 }]);
});

test("ngày có thu chưa nhập: báo chưa nhập, dòng tổng đếm mỗi ngày 1 lần", () => {
  const { rows, total } = reconcile({
    ...range, cash: [pay(D, "bank", 100), pay("2027-01-06", "bank", 40), pay("2027-01-06", "cash", 5)], receipts: [got(D, "bank", 100)],
  });
  assert.deepEqual(rows.map((r) => [r.missingDays, r.received, r.status]), [[1, 100, "missing"], [0, null, "match"], [1, null, "missing"]]);
  assert.deepEqual([total.missingDays, total.status], [1, "missing"]);
});

test("nhận nhiều hơn dự kiến là thừa", () => {
  const { rows } = reconcile({ ...range, cash: [pay(D, "cash", 10)], receipts: [got(D, "cash", 12)] });
  assert.deepEqual([rows[2].diff, rows[2].status], [2, "over"]);
});
