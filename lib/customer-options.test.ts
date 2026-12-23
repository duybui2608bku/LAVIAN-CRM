import assert from "node:assert/strict";
import { test } from "node:test";
import { CUSTOMER_OPTIONS, instagramUsername, isFollowUpStage, isManualSource, isMetaLead, leadSource, MANUAL_SOURCES, needsAppointment, needsDeposit, phoneOptional, raiseStage, sourceValue } from "./customer-options.ts";
import { isLocale, locales } from "../i18n/config.ts";

test("fixed stages and sources match the requested values", () => {
  assert.deepEqual(CUSTOMER_OPTIONS.filter((o) => o.kind === "stage").map((o) => o.value),
    ["consulting", "potential", "consider", "deposited", "booked", "show_up", "purchase"]);
  assert.deepEqual(CUSTOMER_OPTIONS.filter((o) => o.kind === "source").map((o) => o.value),
    ["instagrams", "whatsapp"]);
});

test("source: WA thread → whatsapp, otherwise instagrams", () => {
  assert.equal(leadSource("https://smax.ai/chats/waw84901234567?tid=1"), "whatsapp");
  assert.equal(leadSource("https://smax.ai/chats/ig123?tid=1"), "instagrams");
  assert.equal(leadSource(null), "instagrams");
});

test("nguồn chọn tay: Khác lưu null, giá trị lạ bị từ chối", () => {
  assert.deepEqual(MANUAL_SOURCES.map(sourceValue), ["whatsapp", "instagrams", null]);
  assert.ok(isManualSource("other"));
  assert.ok(!isManualSource("facebook") && !isManualSource(undefined) && !isManualSource(null));
});

test("phone optional only for Instagram", () => {
  assert.equal(phoneOptional(leadSource("https://smax.ai/chats/ig123?tid=1")), true);
  assert.equal(phoneOptional(leadSource("https://smax.ai/chats/waw84901234567?tid=1")), false);
  assert.equal(phoneOptional(null), false);
});

test("instagram username: only valid IG characters", () => {
  assert.equal(instagramUsername("ariana.s_1"), "ariana.s_1");
  assert.equal(instagramUsername("x/../y"), null);
  assert.equal(instagramUsername(undefined), null);
  assert.equal(instagramUsername(null), null);
});

test("chọn được en / vi / id", () => {
  assert.deepEqual(locales, ["en", "vi", "id"]);
  assert.equal(isLocale("id"), true);
  assert.equal(isLocale("fr"), false);
});

test("Tiềm năng / Cân nhắc là lịch nhắc, chỉ Booking bắt lịch hẹn", () => {
  assert.ok(isFollowUpStage("potential") && isFollowUpStage("consider"));
  assert.ok(!isFollowUpStage("booked") && !isFollowUpStage(""));
  assert.ok(needsAppointment("booked", "potential"));
  assert.ok(!needsAppointment("booked", "booked"));
  assert.ok(!needsAppointment("potential") && !needsAppointment("consider"));
});

test("stage tự nâng, không hạ", () => {
  for (const s of ["", "consulting", "potential", "consider"]) assert.equal(raiseStage(s, "booked"), "booked");
  assert.equal(raiseStage("booked", "deposited"), "deposited");
  for (const s of ["deposited", "show_up", "purchase"]) assert.equal(raiseStage(s, "booked"), s);
  assert.equal(raiseStage("purchase", "deposited"), "purchase");
});

test("vừa chọn Đã đặt cọc mới bắt số tiền", () => {
  assert.ok(needsDeposit("deposited", "booked") && needsDeposit("deposited"));
  assert.ok(!needsDeposit("deposited", "deposited") && !needsDeposit("booked"));
});

test("Meta Lead: WhatsApp chỉ khi stage từ Tiềm năng trở lên, kênh khác luôn gửi", () => {
  for (const s of ["potential", "booked", "deposited", "show_up", "purchase"]) assert.equal(isMetaLead("whatsapp", s), true);
  for (const s of ["consulting", "consider", "", null]) assert.equal(isMetaLead("whatsapp", s), false);
  assert.equal(isMetaLead("instagrams", "consulting"), true);
  assert.equal(isMetaLead(null, "consider"), true);
});
