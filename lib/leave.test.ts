import assert from "node:assert/strict";
import { test } from "node:test";

import { daysInYear, leaveDays, monthWeeks, weekLanes } from "./leave.ts";

const span = (start_date: string, end_date: string, period = "full") => ({ start_date, end_date, period });

test("số ngày nghỉ", () => {
  assert.equal(leaveDays(span("2026-12-10", "2026-12-12")), 3);
  assert.equal(leaveDays(span("2026-12-10", "2026-12-10", "morning")), 0.5);
  assert.equal(leaveDays(span("2026-02-27", "2026-03-02")), 4);
});

test("ngày nghỉ trong năm — cắt đơn vắt năm", () => {
  assert.equal(daysInYear([span("2026-12-30", "2027-01-02"), span("2026-05-01", "2026-05-01", "afternoon")], 2026), 2.5);
  assert.equal(daysInYear([span("2026-12-30", "2027-01-02")], 2027), 2);
});

test("lưới tháng bắt đầu Thứ 2, phủ trọn tháng", () => {
  const weeks = monthWeeks("2026-12"); // 01/12/2026 là Thứ 3
  assert.equal(weeks[0][0], "2026-11-30");
  assert.equal(weeks.at(-1)!.at(-1), "2027-01-03");
  assert.equal(weeks.length, 5);
  assert.ok(weeks.every((w) => w.length === 7));
  assert.equal(monthWeeks("2026-02").length, 5); // 01/02/2026 là Chủ nhật
  assert.equal(monthWeeks("2027-02").length, 4); // 01/02/2027 là Thứ 2, 28 ngày
});

test("xếp làn trong tuần", () => {
  const week = monthWeeks("2026-12")[1]; // 07 → 13/12
  const a = { id: "a", ...span("2026-12-05", "2026-12-08") }; // vắt từ tuần trước
  const b = { id: "b", ...span("2026-12-08", "2026-12-09") }; // trùng a ngày 08 → làn 2
  const c = { id: "c", ...span("2026-12-10", "2026-12-20") }; // làn 1 trống từ cột 3
  const placed = weekLanes([c, b, a], week);
  const by = (id: string) => placed.find((p) => p.item.id === id)!;
  assert.deepEqual([by("a").lane, by("a").col, by("a").span, by("a").clipStart, by("a").clipEnd], [0, 0, 2, true, false]);
  assert.deepEqual([by("b").lane, by("b").col, by("b").span], [1, 1, 2]);
  assert.deepEqual([by("c").lane, by("c").col, by("c").span, by("c").clipEnd], [0, 3, 4, true]);
});
