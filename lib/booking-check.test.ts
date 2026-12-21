import assert from "node:assert/strict";
import { test } from "node:test";

import { countResults, localTime, maskPrivate, numberedChat, parseAnswers, resultOf, type BookingCheck } from "./booking-check.ts";
import type { ChatMessage } from "./smax-messages.ts";

const msg = (id: string, out: boolean, text: string): ChatMessage => ({ id, out, text, at: "2026-12-20T18:30:00Z", images: [], files: 0 });
const chat = [msg("a", true, "Besok jam 2 ya kak?"), msg("b", false, "Oke kak")];
const at = "2026-12-22T07:00:00Z";
const check = (p: Partial<BookingCheck>): BookingCheck =>
  ({ verdict: "agreed", reason_vi: "", reason_en: "", evidence: [], checked_for: at, checked_at: at, review: null, ...p });
const row = (visit_status: string, c: BookingCheck | null) => ({ visit_status, scheduled_at: at, check: c });

test("che SĐT, email, link, dãy số dài; giữ giá tiền, ngày giờ", () => {
  for (const s of ["0812-3456-7890", "+62 812 3456 7890", "6281234567890", "+84 912 345 678", "1234567890123456", "1234 5678 9012"]) assert.equal(maskPrivate(`wa ${s} ya`), "wa [số] ya", s);
  assert.equal(maskPrivate("a.b@mail.com https://x.co/a?b=1"), "[email] [link]");
  for (const s of ["Rp 1.500.000", "Rp 12.500.000", "tgl 22/12/2026 jam 14:00", "22-12-2026 14.00"]) assert.equal(maskPrivate(s), s);
});

test("giờ theo UTC+7, đánh số dòng", () => {
  assert.equal(localTime("2026-12-20T18:30:00Z"), "21/12/2026 01:30");
  assert.equal(numberedChat(chat).split("\n")[1], "2. 21/12/2026 01:30 C: Oke kak");
});

const res = (id: number, verdict: string, evidence: unknown) => ({ id, verdict, reason_vi: "vì", reason_en: "why", evidence });
const one = (verdict: string, evidence: unknown, incomplete = false) =>
  parseAnswers(JSON.stringify({ results: [res(1, verdict, evidence)] }), [{ messages: chat, incomplete }])[0];

test("bằng chứng lấy từ tin gốc, bỏ số dòng không có", () => {
  const a = one("agreed", [2, 1, 2, 99]);
  assert.equal(a?.verdict, "agreed");
  assert.deepEqual(a?.evidence.map((e) => e.id), ["a", "b"]);
});

test("thiếu căn cứ → chưa rõ; sai định dạng → null", () => {
  assert.equal(one("agreed", [1])?.verdict, "unclear");
  assert.equal(one("not_agreed", [2], true)?.verdict, "unclear");
  assert.equal(one("not_agreed", [])?.verdict, "not_agreed");
  assert.equal(one("fake", [1]), null);
  assert.deepEqual(parseAnswers("xin lỗi", [{ messages: chat, incomplete: false }]), [null]);
});

test("gộp nhiều booking: ghép theo id, thiếu hoặc trùng id → null", () => {
  const other = [msg("x", false, "mahal"), msg("y", false, "ga jadi")];
  const chats = [chat, other, chat, chat].map((messages) => ({ messages, incomplete: false }));
  const raw = "```json\n" + JSON.stringify({ results: [res(2, "not_agreed", [2]), res(1, "agreed", [2]), res(4, "agreed", [2]), res(4, "not_agreed", [2])] }) + "\n```";
  const [a, b, c, d] = parseAnswers(raw, chats);
  assert.deepEqual([a?.verdict, a?.evidence[0].id, b?.verdict, b?.evidence[0].id, c, d], ["agreed", "b", "not_agreed", "y", null, null]);
});

test("mỗi lịch đúng 1 kết quả; đã đến thắng, đổi giờ thì kiểm tra lại", () => {
  assert.equal(resultOf(row("done", check({ verdict: "not_agreed" }))), "arrived");
  assert.equal(resultOf(row("waiting", check({ checked_for: "2026-12-21T07:00:00Z" }))), "unchecked");
  assert.equal(resultOf(row("waiting", check({ checked_for: "2026-12-22T07:00:00+00:00" }))), "agreed");
  const c = countResults([row("waiting", null), row("waiting", check({ verdict: null, review: "fake" })), row("waiting", check({ verdict: "no_chat" })), row("arrived", null)]);
  assert.deepEqual([c.total, c.unchecked, c.no_chat, c.arrived, c.fake], [4, 2, 1, 1, 1]);
});
