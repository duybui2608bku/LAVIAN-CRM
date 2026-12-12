import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPhone, isValidPhone, normalizePhone, phoneQuery } from "./phone.ts";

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
  assert.equal(formatPhone("+6281295759045"), "0812-9575-9045");
  assert.equal(formatPhone("628129926516"), "0812-9926-516");
  assert.equal(formatPhone("62885810304734"), "0885-8103-04734");
  assert.equal(formatPhone("081212141243"), "0812-1214-1243");
  assert.equal(formatPhone("0811-1011-23558"), "0811-1011-23558");
  assert.equal(formatPhone("0895421360504"), "0895-4213-60504");
  assert.equal(formatPhone("08119727970"), "0811-9727-970");
  assert.equal(formatPhone("0856933186"), "0856-933-186");
  assert.equal(formatPhone("811-813-549"), "0811-813-549");
  assert.equal(formatPhone("812-9992-8328"), "0812-9992-8328");
  assert.equal(formatPhone("+083877253926"), "0838-7725-3926");
});

test("formatPhone: non-Indonesian-mobile kept as typed", () => {
  assert.equal(formatPhone("+84 912 345 678"), "84 912 345 678");
  assert.equal(formatPhone("021555"), "021555");
  assert.equal(formatPhone(""), "");
});
