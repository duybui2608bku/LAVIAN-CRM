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

test("statsOf: số thật tháng 12/2026, các ô cộng khớp nhau", () => {
  const t = { ...Object.fromEntries(METRICS.map((m) => [m, 0])), messages: 4000, bookings: 658, newBookings: 618, due: 594, arrivals: 368, newArrivals: 326,
    cancelled: 59, rescheduled: 125, noShows: 41, purchases: 325 } as Totals;
  const s = statsOf(t);
  assert.deepEqual([s.oldBookings, s.broken, s.notBought], [40, 184, 43]);
  assert.equal(s.arrivals! + s.broken! + s.noShows! + 1, s.due); // 1 lịch chưa tới giờ
  assert.deepEqual([s.arrivalRate, s.closeRate!.toFixed(2)], [0.0815, "0.88"]);
  assert.equal(statsOf({ ...t, arrivals: 0 }).closeRate, null);
  assert.deepEqual([statsOf({ ...t, purchases: null }).notBought, statsOf({ ...t, rescheduled: null }).broken], [null, null]);
  for (const k of KPI_KEYS) assert.ok(k in s, k);
});

test("countLevels: từ 4 là tốt, từ 2 trở xuống là xấu", () => {
  assert.deepEqual(countLevels([5, 4, 11 / 3, 3, 2, 1]), { total: 6, good: 2, neutral: 2, bad: 2 });
});
