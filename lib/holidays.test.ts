import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { HOLIDAYS } from "./holidays.ts";

test("ngày lễ 2027 đủ 18 lễ + 8 nghỉ chung, ngày hợp lệ", () => {
  const rows = Object.entries(HOLIDAYS).filter(([d]) => d.startsWith("2027-"));
  assert.equal(rows.filter(([, h]) => !h!.joint).length, 18);
  assert.equal(rows.filter(([, h]) => h!.joint).length, 8);
  for (const [d] of rows) assert.equal(new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10), d);
});

test("mọi ngày lễ có tên ở 3 ngôn ngữ", () => {
  for (const locale of ["vi", "en", "id"]) {
    const { leave } = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), "utf8"));
    for (const h of Object.values(HOLIDAYS)) assert.ok(leave[`holiday_${h!.name}`], `${locale}: ${h!.name}`);
  }
});
