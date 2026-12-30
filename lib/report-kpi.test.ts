import assert from "node:assert/strict";
import { test } from "node:test";

import { countLevels } from "./ratings.ts";
import { KPI_KEYS, kpiResult, monthEnd, monthProgress, statsOf, targetFor, targetsOf, type KpiRow } from "./report-kpi.ts";
import { METRICS, type Totals } from "./reports.ts";

const row = (month: string, metric: string, target: number | null): KpiRow => ({ month, metric, target });

test("targetsOf: tháng chưa đặt lấy tháng gần nhất trước đó; null = thôi đặt; chỉ số lạ bỏ qua", () => {
  const rows = [row("2026-12-01", "adsPct", 0.12), row("2026-11-01", "adsPct", 0.15), row("2026-11-01", "messages", 3000), row("2027-01-01", "messages", null), row("2026-11-01", "old", 1)];
  assert.deepEqual(targetsOf(rows, "2026-10-01"), {});
  assert.deepEqual(targetsOf(rows, "2026-11-01"), { adsPct: 0.15, messages: 3000 });
  assert.deepEqual(targetsOf(rows, "2026-12-01"), { adsPct: 0.12, messages: 3000 });
  assert.deepEqual(targetsOf(rows, "2027-02-01"), { adsPct: 0.12 });
});

test("targetFor: cộng dồn chia theo số ngày từng tháng, tỉ lệ so thẳng", () => {
  const rows = [row("2026-11-01", "messages", 3000), row("2026-12-01", "messages", 6200), row("2026-11-01", "closeRate", 0.9)];
  assert.equal(targetFor(rows, "messages", "2026-11-01", "2026-11-07"), 700);
  assert.equal(targetFor(rows, "messages", "2026-11-30", "2026-12-02"), 100 + 400);
  assert.equal(targetFor(rows, "messages", "2026-12-01", "2026-12-31"), 6200);
  assert.equal(targetFor(rows, "messages", "2026-10-31", "2026-11-02"), null); // tháng 10 chưa đặt
  assert.equal(targetFor(rows, "closeRate", "2026-10-31", "2026-11-02"), 0.9);
});

test("kpiResult: chi phí thấp hơn là đạt, sát mục tiêu không hiện 100%", () => {
  assert.deepEqual(kpiResult("closeRate", 0.9, 0.9), { met: true, share: 1 });
  assert.deepEqual(kpiResult("avgOrder", 4_990_000, 5_000_000), { met: false, share: 0.99 });
  assert.equal(kpiResult("adsPct", 0.116, 0.12).met, true);
  assert.equal(kpiResult("adsPct", 0.17, 0.12).met, false);
});

test("monthProgress: số của demo (27/12, 1,6 / 2 tỷ)", () => {
  const p = monthProgress(1_600_000_000, 2_000_000_000, "2026-12-27");
  assert.deepEqual([p.left, p.share, p.missing, p.perDay], [4, 0.8, 400_000_000, 100_000_000]);
  assert.equal(Math.round(p.forecast / 1e7), 184);
  assert.equal(p.time.toFixed(3), "0.871");
  assert.equal(monthProgress(5, 10, "2026-12-31").perDay, null); // hết tháng
  assert.equal(monthProgress(12, 10, "2026-12-30").missing, 0);
  assert.equal(monthProgress(12, null, "2026-12-30").share, null);
  assert.deepEqual([monthEnd("2028-02-10"), monthEnd("2026-12-01")], ["2028-02-29", "2026-12-31"]);
});

test("statsOf: chỉ số ghép, mẫu 0 → null; KPI nào cũng có số thật để so", () => {
  const t = { ...Object.fromEntries(METRICS.map((m) => [m, 0])), messages: 1500, due: 150, arrivals: 120, purchases: 108, revenue: 480, collected: 240, adsPct: 0.125 } as Totals;
  const s = statsOf(t);
  assert.deepEqual([s.arrivalRate, s.showRate, s.closeRate, s.buyRate, s.revenuePerArrival, s.collectedRate, s.mer], [0.08, 0.8, 0.9, 0.072, 4, 0.5, 8]);
  assert.equal(statsOf({ ...t, arrivals: 0, adsPct: null }).closeRate, null);
  for (const k of KPI_KEYS) assert.ok(k in s, k);
});

test("countLevels: từ 4 là tốt, từ 2 trở xuống là xấu", () => {
  assert.deepEqual(countLevels([5, 4, 11 / 3, 3, 2, 1]), { total: 6, good: 2, neutral: 2, bad: 2 });
});
