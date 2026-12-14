// Self-check: chạy bằng `node --test lib/errors/errors.test.ts` (Node ≥ 23).
import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import { AppError, isAppError, normalizeError } from "./index.ts";

test("giữ nguyên AppError", () => {
  const e = new AppError("x", { code: "C", status: 1 });
  assert.equal(normalizeError(e), e);
});

test("chuẩn hoá giá trị không phải Error", () => {
  const e = normalizeError("boom");
  assert.ok(isAppError(e));
  assert.equal(e.code, "UNKNOWN");
  assert.ok(e.message.length > 0);
});

test("chuẩn hoá lỗi Zod", () => {
  const r = z.object({ name: z.string() }).safeParse({});
  assert.ok(!r.success);
  const e = normalizeError(r.error);
  assert.equal(e.code, "VALIDATION_ERROR");
  assert.equal(e.status, 400);
});

test("chuẩn hoá lỗi kiểu Supabase", () => {
  const e = normalizeError({ message: "row not found", code: "PGRST116" });
  assert.equal(e.code, "PGRST116");
  assert.equal(e.message, "row not found");
});

test("ghi log lỗi ngoài dự kiến, che dữ liệu khách, bỏ qua luật nghiệp vụ", () => {
  const { error, warn } = console;
  const out: string[] = [];
  console.error = (m: string) => out.push(`E ${m}`);
  console.warn = (m: string) => out.push(`W ${m}`);
  try {
    normalizeError({ message: "deposit_below_used", code: "P0001" });
    normalizeError(new AppError("x"));
    normalizeError({ message: 'invalid input: "Siti 0812-0000-1243" Key (phone)=(0812-0000-1243), goi 6281200001243', code: "22P02" });
    normalizeError(new TypeError("x is not a function"));
    normalizeError(new Error("Facebook API 500"));
  } finally {
    Object.assign(console, { error, warn });
  }
  assert.deepEqual(out, [
    "E [app] 22P02: invalid input: … Key …=…, goi …",
    "E [app] TypeError: x is not a function",
    "W [app] Error: Facebook API 500",
  ]);
});
