import assert from "node:assert/strict";
import { test } from "node:test";

import { reminderState } from "./reminders.ts";

const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const iso = (ms: number) => new Date(ms).toISOString();
const now = at(2026, 11, 18, 10);

test("trạng thái lịch nhắc", () => {
  assert.equal(reminderState({ remind_at: iso(at(2026, 11, 18, 15)), done_at: null }, now), "today");
  assert.equal(reminderState({ remind_at: iso(at(2026, 11, 18, 9)), done_at: null }, now), "overdue");
  assert.equal(reminderState({ remind_at: iso(at(2026, 11, 17, 15)), done_at: null }, now), "overdue");
  assert.equal(reminderState({ remind_at: iso(at(2026, 11, 19, 9)), done_at: null }, now), "upcoming");
  assert.equal(reminderState({ remind_at: iso(at(2026, 11, 17, 9)), done_at: iso(now) }, now), "done");
});
