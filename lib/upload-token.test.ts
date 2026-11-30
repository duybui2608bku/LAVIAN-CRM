// Self-check: `node --test lib/upload-token.test.ts` (Node ≥ 23).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createUploadToken, UPLOAD_TOKEN_TTL_MS, verifyUploadToken } from "./upload-token.ts";

const now = 1_800_000_000_000;

test("verifyUploadToken: token còn hạn, đúng khoá", () => {
  const token = createUploadToken("k1", now);
  assert.equal(verifyUploadToken(token, "k1", now + 1000), true);
});

test("verifyUploadToken: sai khoá / hết hạn / sửa hạn / rác", () => {
  const token = createUploadToken("k1", now);
  assert.equal(verifyUploadToken(token, "k2", now), false);
  assert.equal(verifyUploadToken(token, "k1", now + UPLOAD_TOKEN_TTL_MS + 1), false);
  const [, sig] = token.split(".");
  assert.equal(verifyUploadToken(`${now + UPLOAD_TOKEN_TTL_MS - 1}.${sig}`, "k1", now), false);
  assert.equal(verifyUploadToken("", "k1", now), false);
  assert.equal(verifyUploadToken("abc.def", "k1", now), false);
});
