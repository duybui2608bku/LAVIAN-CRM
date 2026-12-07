import assert from "node:assert/strict";
import { test } from "node:test";
import { CODE128_PATTERNS, code128 } from "./barcode.ts";

test("bảng Code 128: 106 ký hiệu 11 module + Stop 13 module, không trùng, tổng vạch chẵn", () => {
  assert.equal(CODE128_PATTERNS.length, 107);
  assert.equal(new Set(CODE128_PATTERNS).size, 107);
  const sum = (s: string) => [...s].reduce((a, c) => a + Number(c), 0);
  CODE128_PATTERNS.slice(0, 106).forEach((p, i) => {
    assert.equal(p.length, 6, `ký hiệu ${i}`);
    assert.equal(sum(p), 11, `ký hiệu ${i}`);
    assert.equal((Number(p[0]) + Number(p[2]) + Number(p[4])) % 2, 0, `ký hiệu ${i}`);
  });
  assert.equal(sum(CODE128_PATTERNS[106]), 13);
});

test("code128: Start B + ký tự + checksum + Stop", () => {
  const bars = code128("LV8K2Q9X");
  const total = bars.reduce((a, b) => a + b, 0);
  assert.equal(total, 11 * (8 + 2) + 13);
  // Start B ở đầu, Stop ở cuối.
  assert.deepEqual(bars.slice(0, 6), [2, 1, 1, 2, 1, 4]);
  assert.deepEqual(bars.slice(-7), [2, 3, 3, 1, 1, 1, 2]);
  // Checksum "A" = (104 + 33·1) mod 103 = 34 → "131123".
  assert.deepEqual(code128("A").slice(12, 18), [1, 3, 1, 1, 2, 3]);
  assert.throws(() => code128("Đ"));
});
