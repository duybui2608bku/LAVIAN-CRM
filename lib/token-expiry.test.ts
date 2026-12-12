import assert from "node:assert/strict";
import { test } from "node:test";

import { daysLeft, jwtDaysLeft } from "./token-expiry.ts";

const now = Date.parse("2026-12-12T00:00:00Z");
const jwt = (payload: object) => `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.s`;

test("jwtDaysLeft: đọc exp; hết hạn → âm; không phải JWT / không có exp → null", () => {
  assert.equal(jwtDaysLeft(jwt({ exp: now / 1000 + 4.5 * 86_400 }), now), 4);
  assert.equal(jwtDaysLeft(jwt({ exp: now / 1000 - 60 }), now), -1);
  assert.equal(jwtDaysLeft(jwt({ sub: "x" }), now), null);
  assert.equal(jwtDaysLeft("khong-phai-jwt", now), null);
  assert.equal(jwtDaysLeft(undefined, now), null);
  assert.equal(daysLeft(now / 1000, now), 0);
});
