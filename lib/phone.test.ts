import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPhone, isValidPhone, normalizePhone, phoneQuery, smaxPhone } from "./phone.ts";

test("phone stays text, drops plus signs, and has no length limit", () => {
  assert.equal(normalizePhone("+72"), "72");
  assert.equal(normalizePhone("001"), "001");
  assert.equal(normalizePhone("7".repeat(100)), "7".repeat(100));
  assert.equal(normalizePhone(" +72 123-456 "), "72 123-456");
});

test("isValidPhone rejects letters and other symbols", () => {
  assert.equal(isValidPhone("+62 812-345"), true);
  assert.equal(isValidPhone("0812345"), true);
  assert.equal(isValidPhone("0812abc345"), false);
  assert.equal(isValidPhone("abc"), false);
  assert.equal(isValidPhone("(0812).345"), false);
  assert.equal(isValidPhone(" - "), false);
});

test("phoneQuery: ô tìm là SĐT hay tên", () => {
  assert.equal(phoneQuery("0812 0000 0001"), "0812 0000 0001");
  assert.equal(phoneQuery("+62 (812) 000.001"), "62 812 000001");
  assert.equal(phoneQuery("Dsi"), null);
  assert.equal(phoneQuery("Ani 2"), null);
  assert.equal(phoneQuery(" - "), null);
  assert.equal(phoneQuery(""), null);
});

test("formatPhone: Indonesian mobile → 0xxx-xxxx-xxxx", () => {
  assert.equal(formatPhone("+6281200009045"), "0812-0000-9045");
  assert.equal(formatPhone("628120000516"), "0812-0000-516");
  assert.equal(formatPhone("62885800004734"), "0885-8000-04734");
  assert.equal(formatPhone("081200001243"), "0812-0000-1243");
  assert.equal(formatPhone("0811-0000-23558"), "0811-0000-23558");
  assert.equal(formatPhone("0895400000504"), "0895-4000-00504");
  assert.equal(formatPhone("08110000970"), "0811-0000-970");
  assert.equal(formatPhone("0856000186"), "0856-000-186");
  assert.equal(formatPhone("811-000-549"), "0811-000-549");
  assert.equal(formatPhone("812-0000-8328"), "0812-0000-8328");
  assert.equal(formatPhone("+083800003926"), "0838-0000-3926");
});

test("formatPhone: non-Indonesian-mobile kept as typed", () => {
  assert.equal(formatPhone("+84 912 345 678"), "84 912 345 678");
  assert.equal(formatPhone("021555"), "021555");
  assert.equal(formatPhone(""), "");
});

test("smaxPhone: số WhatsApp đang chat thắng số khách gõ trong tin", () => {
  const phone = "+6281200000002";
  assert.equal(smaxPhone({ phone, whatsappweb: { id: "6281200000001@s.whatsapp.net" } }), "0812-0000-0001");
  assert.equal(smaxPhone({ whatsappweb: { id: "6281200000001@s.whatsapp.net" } }), "0812-0000-0001");
  assert.equal(smaxPhone({ phone }), "0812-0000-0002"); // Instagram
  assert.equal(smaxPhone({ phone, whatsappweb: { id: "120363000000000000@g.us" } }), "0812-0000-0002");
  assert.equal(smaxPhone({ phone, whatsappweb: { id: "99900000000000@lid" } }), "0812-0000-0002");
  assert.equal(smaxPhone({}), "");
});
