import assert from "node:assert/strict";
import { test } from "node:test";

import { bookStart, buildCashBook } from "./cash-book.ts";
import type { CashEntry } from "./cash.ts";

const pay = (amount: number, day: string, method = "bank"): CashEntry => ({ at: `${day}T03:00:00Z`, amount, kind: "payment", method });
const spend = (amount: number, spent_on: string) => ({ amount, spent_on });
const build = (o: Partial<Parameters<typeof buildCashBook>[0]> = {}) =>
  buildCashBook({ from: "2027-01-01", to: "2027-01-02", openings: [{ month: "2027-01-01", amount: 490_280 }], cash: [], ads: new Map(), expenses: [], ...o });

test("tồn cuối = tồn đầu + thu − chi, chuyển sang ngày sau (số của bản demo)", () => {
  const { days, total } = build({
    cash: [pay(34_760, "2027-01-01"), pay(100_000, "2027-01-02")],
    ads: new Map([["2027-01-01", 5_040], ["2027-01-02", 10_000]]),
    expenses: [spend(4_000, "2027-01-01"), spend(6_000, "2027-01-01"), spend(5_000, "2027-01-02")],
  });
  assert.deepEqual(days.map((d) => [d.open, d.income, d.ads, d.other, d.out, d.net, d.close]), [
    [490_280, 34_760, 5_040, 10_000, 15_040, 19_720, 510_000],
    [510_000, 100_000, 10_000, 5_000, 15_000, 85_000, 595_000],
  ]);
  assert.deepEqual([total!.open, total!.income, total!.out, total!.net, total!.close], [490_280, 134_760, 30_040, 104_720, 595_000]);
});

test("kỳ bắt đầu giữa tháng: tồn đầu cộng dồn từ ngày 1; tháng sau không nhập thì chạy tiếp", () => {
  const openings = [{ month: "2026-12-01", amount: 100 }];
  assert.equal(bookStart(openings, "2027-01-02"), "2026-12-01");
  const { days } = build({ from: "2027-01-02", openings, cash: [pay(50, "2026-12-15"), pay(7, "2026-11-30")], expenses: [spend(20, "2027-01-01")] });
  assert.deepEqual(days.map((d) => [d.date, d.open]), [["2027-01-02", 130]]);
});

test("tháng có nhập thì lấy số nhập; trước lần nhập đầu tiên không có tồn", () => {
  const range = { from: "2026-12-31", to: "2027-01-01", cash: [pay(50, "2026-12-31")] };
  assert.deepEqual(build({ ...range, openings: [{ month: "2026-12-01", amount: 100 }, { month: "2027-01-01", amount: 140 }] }).days.map((d) => [d.open, d.close]), [[100, 150], [140, 140]]);
  assert.deepEqual(build({ ...range, openings: [{ month: "2027-01-01", amount: 0 }] }).days.map((d) => [d.open, d.close]), [[null, null], [0, 0]]);
});

test("Facebook lỗi: chi và tồn cuối không có, Thực thu và Chi khác vẫn có", () => {
  const { days, total } = build({ ads: null, cash: [pay(10, "2027-01-01")], expenses: [spend(3, "2027-01-01")] });
  assert.deepEqual([days[0].open, days[0].close, days[1].open], [490_280, null, null]);
  assert.deepEqual([total!.income, total!.other, total!.ads, total!.out, total!.close], [10, 3, null, null, null]);
});

test("thu theo phương thức cộng lại bằng Thực thu; ngày theo giờ UTC+7", () => {
  const { days } = build({
    cash: [pay(5, "2027-01-01", "cash"), pay(6, "2027-01-01", "card"), { at: "2026-12-31T17:00:00Z", amount: 4, kind: "deposit" },
      { at: "2027-01-01T05:00:00Z", amount: -2, kind: "refund", method: "bank" }],
  });
  assert.deepEqual(days[0].receipts, { cash: 5, bank: 0, card: 6, deposit: 4, refund: -2 });
  assert.equal(days[0].income, 13);
});
