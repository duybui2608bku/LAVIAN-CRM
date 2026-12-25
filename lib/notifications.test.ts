import assert from "node:assert/strict";
import { test } from "node:test";

import dayjs from "dayjs";

import { groupByDay, mergeNotification, notificationIcon, notificationParts, todayUtc7, type AppNotification } from "./notifications.ts";

const n = (id: string, ref: string | null, read = false): AppNotification => ({
  id, kind: "appointment_rescheduled", data: {}, link: null, ref, read_at: read ? "2026-11-28T00:00:00Z" : null,
  created_at: "2026-11-28T00:00:00Z",
});

test("gộp thông báo cùng ref: thay bản chưa đọc, giữ bản đã đọc", () => {
  const list = [n("a", "appt:1"), n("b", "appt:1", true), n("c", "appt:2")];
  assert.deepEqual(mergeNotification(list, n("d", "appt:1"), 20).map((x) => x.id), ["d", "b", "c"]);
  assert.deepEqual(mergeNotification(list, n("e", null), 2).map((x) => x.id), ["e", "a"]);
  assert.deepEqual(mergeNotification(list, n("a", "appt:9"), 20).map((x) => x.id), ["a", "b", "c"]); // không trùng id
});

test("chữ thông báo theo kind", () => {
  assert.deepEqual(notificationParts({ kind: "journey_digest", data: { today: 0, overdue: 3 } }), [["journeyOverdue", { n: 3 }]]);
  assert.deepEqual(notificationParts({ kind: "journey_digest", data: { today: 1, overdue: 0, care: 2 } }),
    [["journeyToday", { n: 1 }], ["careWaiting", { n: 2 }]]);
  assert.deepEqual(notificationParts({ kind: "card_refunded", data: { code: "LV1", customer: "A", amount: 1000, service: "Mày" } })[0][0],
    "card_refunded_service");
  assert.equal(notificationParts({ kind: "tour_pending", data: { customer: "B", tour_date: "2026-12-01" } })[0][1]?.date, "01-12");
  assert.deepEqual(notificationParts({ kind: "unknown", data: {} }), []);
  assert.equal(notificationParts({ kind: "feedback_new", data: { kind: "suggestion", by: "A", title: "T" } })[0][0], "feedback_new_suggestion");
  assert.equal(notificationParts({ kind: "feedback_status", data: { status: "resolved", title: "T" } })[0][0], "feedback_status_resolved");
});

test("icon theo nhóm", () => {
  assert.equal(notificationIcon("follow_up_digest"), "digest");
  assert.equal(notificationIcon("tour_assigned"), "tour");
  assert.equal(notificationIcon("document_reply"), "document");
  assert.equal(notificationIcon("appointment_arrived"), "calendar");
});

test("ngày UTC+7", () => {
  assert.equal(todayUtc7(Date.parse("2026-11-28T17:30:00Z")), "2026-11-29");
  assert.equal(todayUtc7(Date.parse("2026-11-28T16:30:00Z")), "2026-11-28");
});

test("thông báo nghỉ phép", () => {
  assert.deepEqual(notificationParts({ kind: "leave_requested", data: { by: "An", start_date: "2026-12-10", end_date: "2026-12-12" } }),
    [["leave_requested", { by: "An", range: "10-12 → 12-12" }]]);
  assert.deepEqual(notificationParts({ kind: "leave_auto_approved", data: { by: "An", start_date: "2026-12-28", end_date: "2026-12-28" } }),
    [["leave_auto_approved", { by: "An", range: "28-12" }]]);
  assert.deepEqual(notificationParts({ kind: "leave_rejected", data: { start_date: "2026-12-10", end_date: "2026-12-10", note: "Thiếu người" } }),
    [["leave_rejected", { by: "—", range: "10-12" }], ["leaveNote", { note: "Thiếu người" }]]);
  assert.equal(notificationIcon("leave_approved"), "leave");
});

test("nhóm theo ngày: bỏ nhóm rỗng, giữ thứ tự", () => {
  const at = (id: string, created_at: string) => ({ ...n(id, null), created_at });
  const now = dayjs("2026-12-25T09:00:00");
  const list = [at("a", "2026-12-25T00:05:00"), at("b", "2026-12-24T23:59:00"), at("c", "2026-12-23T10:00:00"), at("d", "2026-11-01T10:00:00")];
  assert.deepEqual(groupByDay(list, now).map(([day, items]) => [day, items.map((x) => x.id)]),
    [["today", ["a"]], ["yesterday", ["b"]], ["earlier", ["c", "d"]]]);
  assert.deepEqual(groupByDay(list.slice(2), now).map(([day]) => day), ["earlier"]);
  assert.deepEqual(groupByDay([], now), []);
});
