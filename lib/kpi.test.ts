import assert from "node:assert/strict";
import { test } from "node:test";

import { dayInRange } from "./kpi.ts";

test("dayInRange: theo ngày UTC+7, gồm cả 2 đầu khoảng", () => {
  const at = "2026-12-24T18:00:00Z"; // 01:00 ngày 25/12 giờ VN
  assert.equal(dayInRange(at, "2026-12-25", "2026-12-25"), true);
  assert.equal(dayInRange(at, "2026-12-24", "2026-12-24"), false);
  assert.equal(dayInRange(at, "2026-12-26", ""), false);
  assert.equal(dayInRange(at, "", "2026-12-25"), true);
});

test("dayInRange: chưa có ngày chỉ khớp khi không lọc", () => {
  assert.equal(dayInRange(null, "", ""), true);
  assert.equal(dayInRange(null, "2026-12-25", "2026-12-25"), false);
});
