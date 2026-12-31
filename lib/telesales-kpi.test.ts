import assert from "node:assert/strict";
import { test } from "node:test";

import { commissionRate, countKpi, incomeOf, kpiScore, kpiTargets, kpiValues, todoOf, type KpiAppointment, type KpiTargetRow } from "./telesales-kpi.ts";

const appt = (id: string, created: string, scheduled: string, visit_status = "waiting", staff_id: string | null = "s1"): KpiAppointment =>
  ({ id, created_at: `${created}T03:00:00Z`, scheduled_at: `${scheduled}T03:00:00Z`, visit_status, booking_confirm: "pending", staff_id });

test("Booking theo ngày tạo; Lịch hẹn, Khách đến theo ngày hẹn, gồm Booking tháng trước", () => {
  const { total, byStaff } = countKpi([
    appt("a", "2026-12-02", "2026-12-05", "done"),
    appt("b", "2026-11-28", "2026-12-01", "arrived"), // Booking tháng trước
    appt("c", "2026-12-30", "2027-01-02"), // hẹn tháng sau
    appt("d", "2026-12-03", "2026-12-04", "cancelled", null), // chưa gán ai
    appt("a", "2026-12-02", "2026-12-05", "done"), // trùng id
  ], "2026-12-01", "2026-12-31", Date.parse("2026-12-20T00:00:00Z"));
  assert.deepEqual(total, { bookings: 3, scheduled: 3, arrived: 2, sameDay: 0, late: 0 });
  assert.deepEqual(byStaff, { s1: { bookings: 2, scheduled: 2, arrived: 2, sameDay: 0, late: 0 } });
});

test("Khách đặt và đến cùng ngày; lịch quá giờ hẹn mà chưa đến", () => {
  const { total } = countKpi([
    appt("a", "2026-12-05", "2026-12-05", "arrived"), appt("b", "2026-12-05", "2026-12-05"), appt("c", "2026-12-05", "2026-12-25"),
    appt("d", "2026-12-05", "2026-12-06", "cancelled"),
  ], "2026-12-01", "2026-12-31", Date.parse("2026-12-20T00:00:00Z"));
  assert.deepEqual([total.sameDay, total.late], [1, 1]);
  const todo = (scheduled_at: string, visit_status: string, booking_confirm: string) => todoOf({ scheduled_at, visit_status, booking_confirm }, Date.parse("2026-12-20T00:00:00Z"));
  assert.deepEqual([todo("2026-12-21T00:00:00Z", "waiting", "pending"), todo("2026-12-21T00:00:00Z", "waiting", "confirmed"), todo("2026-12-19T00:00:00Z", "waiting", "confirmed"),
    todo("2026-12-21T00:00:00Z", "rescheduled", "pending")], ["confirm", null, "late", null]);
});

test("Mức hoa hồng đúng ở từng mốc", () => {
  const at = (arrived: number, messages = 1000) => commissionRate(arrived, messages);
  assert.deepEqual([at(49), at(50), at(80), at(81), at(99), at(100), at(119), at(120), at(150), at(151)],
    [0, 20_000, 20_000, 30_000, 30_000, 40_000, 40_000, 60_000, 60_000, 100_000]);
  assert.equal(commissionRate(3, 20), 60_000); // đúng 15%
  assert.equal(commissionRate(5, 0), 0);
});

test("Hoa hồng + thưởng khớp số trong demo", () => {
  const income = (messages: number | null, arrived: number, sameDay: number) => incomeOf({ bookings: 0, scheduled: 0, arrived, sameDay, late: 0 }, messages);
  const team = [income(714, 134, 27), income(701, 124, 20), income(771, 125, 21), income(711, 123, 18), income(692, 106, 20)];
  assert.deepEqual(team[0], { rate: 100_000, commission: 13_400_000, bonus: 1_350_000 });
  assert.equal(team.reduce((n, i) => n + i.commission!, 0), 61_200_000);
  assert.equal(team.reduce((n, i) => n + i.bonus, 0), 5_300_000);
  assert.deepEqual(income(null, 10, 1), { rate: null, commission: null, bonus: 50_000 });
});

test("Mục tiêu: cả đội và từng người riêng nhau, tháng chưa đặt lấy tháng gần nhất, null = thôi đặt", () => {
  const row = (month: string, staff_id: string | null, metric: string, target: number | null): KpiTargetRow => ({ month, staff_id, metric, target });
  const rows = [
    row("2026-11-01", null, "bookings", 1000), row("2026-12-01", null, "bookings", 1240), row("2026-11-01", null, "arrived", 700),
    row("2026-12-01", null, "arrived", null), row("2026-12-01", "s1", "bookings", 248), row("2027-01-01", null, "messages", 5000), row("2026-12-01", null, "la", 1),
  ];
  assert.deepEqual(kpiTargets(rows, null, "2026-12-01"), { bookings: 1240 });
  assert.deepEqual(kpiTargets(rows, null, "2026-11-01"), { bookings: 1000, arrived: 700 });
  assert.deepEqual(kpiTargets(rows, "s1", "2027-01-01"), { bookings: 248 });
  assert.deepEqual(kpiTargets(rows, "s2", "2026-12-01"), {});
});

test("Điểm KPI: trung bình % đạt, mỗi chỉ số tối đa 100% (khớp số trong demo)", () => {
  const targets = { messages: 992, bookings: 248, scheduled: 279, arrived: 155, arrivedRate: 0.15 };
  const score = (messages: number | null, bookings: number, scheduled: number, arrived: number) => kpiScore(kpiValues({ bookings, scheduled, arrived, sameDay: 0, late: 0 }, messages), targets);
  assert.equal(score(714, 175, 212, 134)!.toFixed(1), "81.0");
  assert.equal(score(701, 177, 219, 124)!.toFixed(1), "80.1");
  assert.equal(score(null, 175, 212, 134), null); // chưa có số SMAX
  const values = kpiValues({ bookings: 10, scheduled: 0, arrived: 0, sameDay: 0, late: 0 }, null);
  assert.equal(kpiScore(values, {}), null);
  assert.equal(kpiScore(values, { bookings: 20 }), 50);
});
