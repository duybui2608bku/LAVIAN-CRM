import assert from "node:assert/strict";
import { test } from "node:test";

import { reportStaffId, telesalesReportScope } from "./permissions.ts";
import { buildPersonalReport, OUTCOMES, outcomeOf, type PersonalAppointment } from "./telesales-personal.ts";

const NOW = Date.parse("2026-12-15T05:00:00Z"); // 12:00 ngày 15 giờ VN
const RANGE = { from: "2026-12-14", to: "2026-12-16", now: NOW };
let seq = 0;
const appt = (p: Partial<PersonalAppointment>): PersonalAppointment => ({
  id: `a${++seq}`, created_at: "2026-12-14T03:00:00Z", scheduled_at: "2026-12-15T03:00:00Z", visit_status: "waiting", booking_confirm: "pending",
  customer: { created_at: "2026-12-14T03:00:00Z", deposit_amount: null, source: "instagrams" }, ...p,
});

test("mỗi lịch đúng 1 kết quả; khách đã đến tính là đã xác nhận", () => {
  const appointments = [
    ...["arrived", "in_progress", "done", "no_purchase", "arrived"].map((visit_status) => appt({ visit_status })),
    appt({ visit_status: "cancelled" }), appt({ booking_confirm: "confirmed" }), appt({}),
    appt({ scheduled_at: "2026-12-15T06:00:00Z" }), appt({ scheduled_at: "2026-12-16T03:00:00Z" }),
  ];
  const { cur } = buildPersonalReport({ ...RANGE, appointments, sold: new Set() });
  assert.equal(cur.scheduled, 10);
  assert.equal(OUTCOMES.reduce((n, k) => n + cur[k], 0), cur.scheduled);
  assert.deepEqual([cur.arrived, cur.overdue, cur.upcoming, cur.confirmed], [5, 2, 2, 6]);
});

test("lịch huỷ, đổi ở ngày sắp tới vẫn là đã có kết quả", () => {
  const scheduled_at = "2026-12-16T03:00:00Z";
  assert.equal(outcomeOf({ scheduled_at, visit_status: "cancelled" }, NOW), "cancelled");
  assert.equal(outcomeOf({ scheduled_at, visit_status: "rescheduled" }, NOW), "rescheduled");
});

test("Lịch hẹn theo ngày hẹn: gồm Booking kỳ trước, bỏ lịch hẹn sau kỳ; trong ngày = tạo đúng ngày hẹn", () => {
  const early = appt({ created_at: "2026-12-13T16:59:00Z", visit_status: "done" }); // 23:59 ngày 13 → đặt trước kỳ, đến trong kỳ
  const later = appt({ scheduled_at: "2027-03-01T03:00:00Z" });
  const today = appt({ created_at: "2026-12-14T17:00:00Z", visit_status: "done", customer: { created_at: "2026-12-14T03:00:00Z", deposit_amount: 500_000, source: "whatsapp" } }); // 00:00 ngày 15
  const { cur, days, sources } = buildPersonalReport({ ...RANGE, appointments: [early, later, today, today], sold: new Set([early.id, today.id]) });
  assert.deepEqual([cur.bookings, cur.deposits, cur.scheduled, cur.scheduledSameDay, cur.arrived, cur.sameDay, cur.bought], [2, 1, 2, 1, 2, 1, 2]);
  assert.deepEqual([sources.instagrams.arrived, sources.whatsapp.arrived, sources.other.arrived], [1, 1, 0]);
  assert.deepEqual([sources.instagrams.bookings, sources.instagrams.bought, sources.whatsapp.bookings], [1, 1, 1]);
  assert.deepEqual(days.map((d) => d.date), ["2026-12-14", "2026-12-15", "2026-12-16"]);
});

test("Booking mới: khách tạo trong kỳ, không cần cùng ngày với Booking", () => {
  const created_at = "2026-12-15T03:00:00Z";
  const customer = (day: string) => ({ created_at: `${day}T03:00:00Z`, deposit_amount: null, source: null });
  const { cur, days } = buildPersonalReport({
    ...RANGE, sold: new Set(),
    appointments: [appt({ created_at, customer: customer("2026-12-14") }), appt({ created_at, customer: customer("2026-12-13") })],
  });
  assert.deepEqual([cur.bookings, cur.newBookings], [2, 1]);
  assert.equal(days[1].newBookings, 1);
});

test("thẻ ở lịch chưa đến không tính là khách mua", () => {
  const a = appt({ visit_status: "waiting" });
  assert.equal(buildPersonalReport({ ...RANGE, appointments: [a], sold: new Set([a.id]) }).cur.bought, 0);
});

test("Telesales luôn nhận số của mình dù gửi id người khác; bộ phận khác không có phạm vi", () => {
  assert.equal(telesalesReportScope({ department: "telesales", permissions: ["customers.view"] }), "own");
  assert.equal(telesalesReportScope({ department: "telesales_leader", permissions: ["telesales.view"] }), "team");
  assert.equal(telesalesReportScope({ department: "sales_leader", permissions: ["customers.view"] }), null);
  assert.equal(reportStaffId("own", "me", "other"), "me");
  assert.equal(reportStaffId("own", "me", null), "me");
  assert.equal(reportStaffId("team", "me", "other"), "other");
  assert.equal(reportStaffId("team", "me", null), null);
});
