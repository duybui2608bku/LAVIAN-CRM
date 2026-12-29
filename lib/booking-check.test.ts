import assert from "node:assert/strict";
import { test } from "node:test";

import { confirmFake, countGroups, groupOf, localTime, maskPrivate, mergeChats, numberedChat, parseAnswers, resultOf, reversibleMask, uniqueRefs, type BookingCheck } from "./booking-check.ts";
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
  assert.equal(numberedChat(chat).split("\n")[1], "2. Mon 21/12/2026 01:30 C: Oke kak");
});

const res = (id: number, verdict: string, evidence: unknown) => ({ id, verdict, reason_vi: "vì", reason_en: "why", evidence });
const one = (verdict: string, evidence: unknown, incomplete = false) =>
  parseAnswers(JSON.stringify({ results: [res(1, verdict, evidence)] }), [{ messages: chat, incomplete, scheduled_at: at }])[0];

test("khách nhắn cả IG và WA: ghép theo giờ, ghi kênh, bằng chứng giữ kênh", () => {
  const ig = { page: "ig1", tid: "ig2" }, wa = { page: "waw6285281304943", tid: "waw62812@s.whatsapp.net" };
  assert.deepEqual(uniqueRefs(wa, [{ ...wa }, ig]), [wa, ig]);
  assert.deepEqual(uniqueRefs(null, [wa]), [wa]);
  const late = { ...msg("w", false, "Oke Sabtu"), at: "2026-12-20T19:00:00Z" };
  const merged = mergeChats([{ ref: wa, messages: [late], incomplete: false }, { ref: ig, messages: chat, incomplete: false }]);
  assert.deepEqual(merged.messages.map((m) => [m.id, m.via]), [["a", "IG"], ["b", "IG"], ["w", "WA-4943"]]);
  assert.equal(numberedChat(merged.messages).split("\n")[2], "3. Mon 21/12/2026 02:00 [WA-4943] C: Oke Sabtu");
  const [a] = parseAnswers(JSON.stringify({ results: [res(1, "agreed", [3])] }), [{ ...merged, scheduled_at: at }]);
  assert.equal(a?.evidence[0].via, "WA-4943");
  const single = mergeChats([{ ref: ig, messages: [], incomplete: false }, { ref: wa, messages: [late], incomplete: true }]);
  assert.deepEqual([single.messages[0].via, single.incomplete], [undefined, true]);
});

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
  assert.deepEqual(parseAnswers("xin lỗi", [{ messages: chat, incomplete: false, scheduled_at: at }]), [null]);
});

test("JSON hỏng 1 dòng vẫn đọc được các dòng khác", () => {
  const chats = [1, 2, 3].map(() => ({ messages: chat, incomplete: false, scheduled_at: at }));
  const tail = '"evidence":[2],"reason_vi":"vì","reason_en":"why"}';
  const raw = `I am a model.\n{"results":[{"id":1,"day":null,"verdict":"no_date":"",${tail},{"id":2,"day":null,"verdict":"no_date":${tail},{"id":3,"day" oops ${tail}]}`;
  assert.deepEqual(parseAnswers(raw, chats).map((a) => a?.verdict), ["no_date", "no_date", undefined]);
  const twice = JSON.stringify(res(1, "agreed", [2]));
  assert.equal(parseAnswers(twice + twice, chats)[0]?.verdict, "agreed");
});

test("ngày khách chốt do máy so với ngày hẹn", () => {
  const by = (verdict: string, day: unknown) =>
    parseAnswers(JSON.stringify({ results: [{ ...res(1, verdict, [2]), day }] }), [{ messages: chat, incomplete: false, scheduled_at: "2026-12-22T17:00:00Z" }])[0]?.verdict;
  assert.equal(by("wrong_date", "23/12/2026"), "agreed"); // 17:00 UTC = 00:00 ngày 23 giờ Indonesia
  assert.equal(by("cancelled", "23/12/2026"), "agreed"); // dời sang đúng ngày này
  assert.equal(by("agreed", "22/12/2026"), "wrong_date");
  assert.equal(by("no_date", "23/12/2026"), "unclear");
  assert.equal(by("cancelled", "22/12/2026"), "cancelled");
  assert.equal(by("no_date", "null"), "no_date");
});

test("gộp nhiều booking: ghép theo id, thiếu hoặc trùng id → null", () => {
  const other = [msg("x", false, "mahal"), msg("y", false, "ga jadi")];
  const chats = [chat, other, chat, chat].map((messages) => ({ messages, incomplete: false, scheduled_at: at }));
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

test("ảo phải được kết luận 2 lần", () => {
  const a = (verdict: "no_date" | "agreed") => ({ verdict, reason_vi: "", reason_en: "", evidence: [] });
  assert.equal(confirmFake(a("no_date"), a("no_date"))?.verdict, "no_date");
  assert.equal(confirmFake(a("no_date"), a("agreed"))?.verdict, "agreed");
  assert.equal(confirmFake(null, a("no_date"))?.verdict, "unclear");
  assert.equal(confirmFake(a("no_date"), null), null);
});

test("che rồi điền lại được khi dịch", () => {
  const { mask, restore } = reversibleMask();
  const a = mask("Bunga / 81200000001, wa 0812-3456-7890"), b = mask("https://x.co/a");
  assert.equal(a, "Bunga / ⟦2⟧, wa ⟦1⟧");
  assert.equal(restore(`Link: ${b}`), "Link: https://x.co/a");
  assert.equal(restore(a), "Bunga / 81200000001, wa 0812-3456-7890");
  assert.equal(restore("⟦9⟧"), "⟦9⟧");
});
