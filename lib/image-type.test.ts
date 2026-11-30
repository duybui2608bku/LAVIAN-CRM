// Self-check: `node --test lib/image-type.test.ts` (Node ≥ 23).
import assert from "node:assert/strict";
import { test } from "node:test";
import { sniffImageType } from "./image-type.ts";

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));

test("sniffImageType: nhận ảnh thật theo magic bytes", () => {
  assert.equal(sniffImageType(bytes([0xff, 0xd8, 0xff, 0xe0], "\0\0\0\0\0\0\0\0")), "image/jpeg");
  assert.equal(sniffImageType(bytes([0x89], "PNG\r\n\x1a\n\0\0\0\0")), "image/png");
  assert.equal(sniffImageType(bytes("GIF89a\0\0\0\0\0\0")), "image/gif");
  assert.equal(sniffImageType(bytes("RIFF\0\0\0\0WEBP")), "image/webp");
  assert.equal(sniffImageType(bytes("\0\0\0\x18ftypheic")), "image/heic");
  assert.equal(sniffImageType(bytes("\0\0\0\x1cftypavif")), "image/avif");
});

test("sniffImageType: chặn SVG / HTML / file ngắn", () => {
  assert.equal(sniffImageType(bytes('<svg xmlns="http://')), null);
  assert.equal(sniffImageType(bytes("<!DOCTYPE html>")), null);
  assert.equal(sniffImageType(bytes([0xff, 0xd8, 0xff])), null);
});
