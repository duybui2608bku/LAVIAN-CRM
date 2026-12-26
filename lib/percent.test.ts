import assert from "node:assert/strict";
import { test } from "node:test";

import { formatPct } from "./percent.ts";

test("formatPct: luôn làm tròn lên số nguyên", () => {
  const pct = (v: number) => formatPct(v, "vi");
  assert.deepEqual([0.121, 0.1201, 0.12, 0.001, 0.999, 1, 1.234].map(pct), ["13%", "13%", "12%", "1%", "100%", "100%", "124%"]);
  assert.equal(pct(0), "0%");
  assert.equal(pct(-0.121), "-13%");
  assert.equal(pct(12.345), "1.235%");
});

test("formatPct: phần trăm tròn không bị sai số số thực đẩy lên", () => {
  for (let whole = 1; whole <= 400; whole++)
    for (let p = 0; p <= 100; p++) if ((whole * p) % 100 === 0) assert.equal(formatPct((whole * p) / 100 / whole, "vi"), `${p}%`);
});
