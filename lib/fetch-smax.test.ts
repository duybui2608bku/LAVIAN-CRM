import assert from "node:assert/strict";
import { test } from "node:test";

import { fetchSmax } from "./fetch-smax.ts";

type Res = { data?: number; error?: string };
async function run(replies: [number, Res][], abortAfter = Infinity) {
  const real = globalThis.fetch;
  const ctrl = new AbortController();
  const seen: Res[] = [];
  let calls = 0;
  globalThis.fetch = async () => {
    const [status, body] = replies[Math.min(calls++, replies.length - 1)];
    return Response.json(body, { status });
  };
  try {
    await fetchSmax<Res>("/x", ctrl.signal, (r) => { seen.push(r); if (seen.length >= abortAfter) ctrl.abort(); }, 1);
  } finally {
    globalThis.fetch = real;
  }
  return { calls, last: seen.at(-1) };
}

test("fetchSmax: lỗi thì tự gọi lại tới khi có số, tối đa 4 lượt", async () => {
  assert.deepEqual(await run([[500, { error: "x" }], [200, { data: 1 }]]), { calls: 2, last: { data: 1 } });
  assert.equal((await run([[500, { error: "x" }]])).calls, 4);
});

test("fetchSmax: yêu cầu sai hoặc đã huỷ thì không gọi lại", async () => {
  assert.equal((await run([[400, { error: "x" }]])).calls, 1);
  assert.equal((await run([[500, { error: "x" }]], 1)).calls, 1);
});
