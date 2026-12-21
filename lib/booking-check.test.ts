import assert from "node:assert/strict";
import { test } from "node:test";

import { countGroups, groupOf, localTime, maskPrivate, numberedChat, parseAnswers, resultOf, type BookingCheck } from "./booking-check.ts";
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
  assert.equal(one("no_date", [2], true)?.verdict, "unclear");
  assert.equal(one("no_date", [])?.verdict, "no_date");
  assert.equal(one("fake", [1]), null);
  assert.deepEqual(parseAnswers("xin lỗi", [{ messages: chat, incomplete: false }]), [null]);
});

test("gộp nhiều booking: ghép theo id, thiếu hoặc trùng id → null", () => {
  const other = [msg("x", false, "mahal"), msg("y", false, "ga jadi")];
  const chats = [chat, other, chat, chat].map((messages) => ({ messages, incomplete: false }));
  const raw = "```json\n" + JSON.stringify({ results: [res(2, "no_date", [2]), res(1, "agreed", [2]), res(4, "agreed", [2]), res(4, "no_date", [2])] }) + "\n```";
  const [a, b, c, d] = parseAnswers(raw, chats);
  assert.deepEqual([a?.verdict, a?.evidence[0].id, b?.verdict, b?.evidence[0].id, c, d], ["agreed", "b", "no_date", "y", null, null]);
});

test("đã đến thắng; đổi giờ hẹn hoặc kết quả kiểu cũ thì kiểm tra lại", () => {
  assert.equal(resultOf(row("done", check({ verdict: "no_date" }))), "arrived");
  assert.equal(resultOf(row("waiting", check({ checked_for: "2026-12-21T07:00:00Z" }))), "unchecked");
  assert.equal(resultOf(row("waiting", check({ checked_for: "2026-12-22T07:00:00+00:00" }))), "agreed");
  assert.equal(resultOf(row("waiting", check({ verdict: "not_agreed" as never }))), "unchecked");
});

test("chưa chốt ngày = ảo; leader kết luận thì theo leader; mỗi lịch đúng 1 nhóm", () => {
  assert.equal(groupOf(row("waiting", check({ verdict: "no_date" }))), "fake");
  assert.equal(groupOf(row("waiting", check({ verdict: "no_date", review: "real" }))), "ok");
  assert.equal(groupOf(row("waiting", check({ review: "fake" }))), "fake");
  for (const verdict of ["wrong_date", "cancelled", "unclear", "no_chat"] as const) assert.equal(groupOf(row("waiting", check({ verdict }))), "ask");
  assert.deepEqual(countGroups([row("waiting", null), row("waiting", check({ verdict: "no_date" })), row("arrived", null), row("waiting", check({ verdict: "no_chat" }))]),
    { total: 4, fake: 1, ask: 1, ok: 1, unchecked: 1 });
});
