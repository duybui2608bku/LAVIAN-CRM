// Self-check: `node --test lib/sheet-data.test.ts` (Node ≥ 23).
import assert from "node:assert/strict";
import { test } from "node:test";
import { crmOnly, SHEET_ENABLED, withoutSheetNotes } from "./sheet-data.ts";

test("crmOnly: tắt sheet → thêm lọc sheet_ref null; bật → giữ nguyên truy vấn", () => {
  const calls: unknown[][] = [];
  const q = { is(...args: unknown[]) { calls.push(args); return this; } };
  crmOnly(q);
  crmOnly(q, "appointment.sheet_ref");
  assert.deepEqual(calls, SHEET_ENABLED ? [] : [["sheet_ref", null], ["appointment.sheet_ref", null]]);
});

test("withoutSheetNotes: chỉ bỏ ghi chú do script nhập sheet ghi", () => {
  const notes = [{ by: "Sheet" }, { by: "Resi" }, { by: null }];
  assert.deepEqual(withoutSheetNotes(notes, false), [{ by: "Resi" }, { by: null }]);
  assert.equal(withoutSheetNotes(notes, true).length, 3);
  assert.deepEqual(withoutSheetNotes(null, false), []);
});
