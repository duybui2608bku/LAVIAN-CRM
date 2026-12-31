import assert from "node:assert/strict";
import { test } from "node:test";

import { formatISODate } from "./date.ts";

test("giá trị trống", () => {
  assert.equal(formatISODate(undefined), "");
  assert.equal(formatISODate(null), "");
});

test("format có zero-pad", () => {
  assert.equal(formatISODate(new Date(2026, 0, 5)), "2026-01-05");
});
