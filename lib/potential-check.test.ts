import assert from "node:assert/strict";
import { test } from "node:test";

import { countReasonGroups, countReasons, needsReasonCheck, parseReasons, reasonGroup, type PotentialCheck, type Reason } from "./potential-check.ts";
import type { ChatMessage } from "./smax-messages.ts";

const msg = (id: string, out: boolean): ChatMessage => ({ id, out, text: id, at: "2026-12-20T03:00:00Z", images: [], files: 0 });
const staffLast = [msg("a", false), msg("b", true)];
const customerLast = [msg("a", true), msg("b", false)];
const answer = (id: number, verdict: string, evidence: number[], day: string | null = null) => ({ id, day, verdict, reason_vi: "vì", reason_en: "why", evidence });
const NOW = "2026-12-25T18:00:00Z"; // đã là 26/12 giờ UTC+7
const one = (verdict: string, evidence: number[], chat = staffLast, day: string | null = null) =>
  parseReasons(JSON.stringify({ results: [answer(1, verdict, evidence, day)] }), [chat], NOW)[0];
const check = (verdict: Reason, checked_at = "2026-12-25T00:00:00Z"): PotentialCheck => ({ verdict, reason_vi: "", reason_en: "", evidence: [], checked_at });

test("bằng chứng lấy từ tin gốc theo số dòng", () => {
  const a = one("price", [1, 1, 99]);
  assert.equal(a?.verdict, "price");
  assert.deepEqual(a?.evidence.map((e) => e.id), ["a"]);
});

test("lý do thuộc về khách mà không có tin của khách → chưa đủ thông tin", () => {
  assert.equal(one("price", [2])?.verdict, "unclear");
  assert.equal(one("ready", [])?.verdict, "unclear");
  assert.equal(one("not_invited", [])?.verdict, "not_invited");
});

test("chưa trả lời chỉ đúng khi tin cuối là của khách", () => {
  assert.equal(one("unanswered", [1])?.verdict, "silent");
  assert.equal(one("unanswered", [2], customerLast)?.verdict, "unanswered");
});

test("muốn đặt nhưng ngày chốt đã qua → chưa hẹn lại; hôm nay, ngày tới hoặc chưa có ngày thì giữ", () => {
  const ready = (day: string | null) => one("ready", [1], staffLast, day)?.verdict;
  assert.equal(ready("25/12/2026"), "postponed");
  assert.equal(ready("26/12/2026"), "ready");
  assert.equal(ready("09/01/2027"), "ready");
  assert.equal(ready(null), "ready");
  assert.equal(ready("besok"), "ready");
  assert.equal(one("ready", [2], staffLast, "25/12/2026")?.verdict, "unclear");
});

test("AI bỏ sót, lẫn khách hoặc trả lý do lạ → null, không đoán", () => {
  const raw = JSON.stringify({ results: [answer(1, "price", [1]), answer(1, "timing", [1]), answer(2, "no_chat", []), answer(4, "price", [1])] });
  assert.deepEqual(parseReasons(raw, [staffLast, staffLast, staffLast, staffLast], NOW).map((a) => a?.verdict), [undefined, undefined, undefined, "price"]);
});

test("đếm theo nhóm và theo lý do", () => {
  const rows = [check("price"), check("price"), check("ready"), check("no_chat"), null].map((c) => ({ check: c }));
  assert.deepEqual(countReasonGroups(rows), { total: 5, book: 1, lavian: 0, customer: 2, unknown: 1, unchecked: 1 });
  assert.deepEqual(countReasons(rows)[0], { reason: "price", n: 2 });
  assert.equal(reasonGroup(check("unanswered")), "lavian");
});

test("phân tích lại sau 24 giờ", () => {
  const now = Date.parse("2026-12-25T12:00:00Z");
  assert.equal(needsReasonCheck(null, now), true);
  assert.equal(needsReasonCheck(check("price"), now), false);
  assert.equal(needsReasonCheck(check("price", "2026-12-24T00:00:00Z"), now), true);
});
