import assert from "node:assert/strict";
import { test } from "node:test";

import { memo, ttlCache } from "./ttl-cache.ts";

test("gọi trùng lúc / còn hạn → chỉ load 1 lần; fresh → load lại", async () => {
  const cache = ttlCache<number>(60_000);
  let calls = 0;
  const load = async () => ++calls;
  assert.equal(await Promise.all([memo(cache, "k", load), memo(cache, "k", load)]).then((r) => r.join()), "1,1");
  assert.equal(await memo(cache, "k", load), 1);
  assert.equal(await memo(cache, "k", load, true), 2);
  assert.equal(await memo(cache, "k", load), 2);
});

test("hết hạn → load lại", async () => {
  const cache = ttlCache<number>(0);
  let calls = 0;
  await memo(cache, "k", async () => ++calls);
  await new Promise((r) => setTimeout(r, 2));
  assert.equal(await memo(cache, "k", async () => ++calls), 2);
});

test("lỗi không bị cache; quá max bỏ mục cũ nhất", async () => {
  const cache = ttlCache<number>(60_000, 2);
  await assert.rejects(memo(cache, "bad", async () => { throw new Error("x"); }));
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(cache.store.has("bad"), false);
  for (const k of ["a", "b", "c"]) await memo(cache, k, async () => 1);
  assert.deepEqual([...cache.store.keys()], ["b", "c"]);
});
