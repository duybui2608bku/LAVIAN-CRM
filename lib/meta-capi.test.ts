import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import { metaEvent, metaPhone } from "./meta-capi.ts";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

test("metaPhone: số lưu dạng 0812-… → 62812…, số có mã nước giữ nguyên", () => {
  assert.equal(metaPhone("0812-1214-1243"), "6281212141243");
  assert.equal(metaPhone("+62 812 1214 1243"), "6281212141243");
  assert.equal(metaPhone("84912345678"), "84912345678");
});

test("metaEvent: event_id theo loại, SĐT + mã khách băm SHA-256", () => {
  const e = metaEvent("Schedule", "appt1", "cust1", "0812-1214-1243", 1_700_000_000_500);
  assert.deepEqual(e, {
    event_name: "Schedule",
    event_time: 1_700_000_000,
    event_id: "schedule-appt1",
    action_source: "chat",
    user_data: { ph: [sha("6281212141243")], external_id: [sha("cust1")] },
  });
  assert.equal(metaEvent("Lead", "cust1", "cust1", "0812-1214-1243").event_id, "lead-cust1");
});
