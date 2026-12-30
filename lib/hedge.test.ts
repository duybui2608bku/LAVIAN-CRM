import assert from "node:assert/strict";
import { test } from "node:test";

import { hedge } from "./hedge.ts";

/** Lượt gọi giả: lượt thứ i trả lời sau `delays[i]` ms (âm = lỗi), nhớ lượt nào bị huỷ. */
function fake(delays: number[]) {
  const aborted: number[] = [];
  let sent = 0;
  const send = (signal: AbortSignal) => {
    const i = sent++;
    return new Promise<number>((resolve, reject) => {
      const timer = setTimeout(() => (delays[i] < 0 ? reject(new Error(`lỗi ${i}`)) : resolve(i)), Math.abs(delays[i]));
      signal.addEventListener("abort", () => {
        clearTimeout(timer);
        aborted.push(i);
        reject(signal.reason);
      });
    });
  };
  return { send, aborted, sent: () => sent };
}

test("hedge: trả lời nhanh thì chỉ gọi 1 lượt", async () => {
  const f = fake([5, 5]);
  assert.equal(await hedge(f.send, 60), 0);
  await new Promise((r) => setTimeout(r, 90));
  assert.equal(f.sent(), 1);
});

test("hedge: lượt đầu treo → lấy lượt 2, huỷ lượt đầu", async () => {
  const f = fake([5_000, 5]);
  assert.equal(await hedge(f.send, 20), 1);
  assert.deepEqual(f.aborted, [0]);
});

test("hedge: lượt đầu chậm nhưng vẫn về trước → lấy lượt đầu, huỷ lượt 2", async () => {
  const f = fake([60, 5_000]);
  assert.equal(await hedge(f.send, 20), 0);
  assert.deepEqual(f.aborted, [1]);
});

test("hedge: lượt đầu lỗi ngay → ném lỗi, không gọi thêm", async () => {
  const f = fake([-5, 5]);
  await assert.rejects(hedge(f.send, 60), /lỗi 0/);
  assert.equal(f.sent(), 1);
});

test("hedge: nhiều lượt liền nhau treo → gọi tiếp tới lượt trả lời được, huỷ các lượt treo", async () => {
  const f = fake([5_000, 5_000, 5_000, 5]);
  assert.equal(await hedge(f.send, 20, 5), 3);
  assert.deepEqual(f.aborted, [0, 1, 2]);
});

test("hedge: không gọi quá số lượt tối đa", async () => {
  const f = fake([250, 5_000, 5_000, 5]);
  assert.equal(await hedge(f.send, 20, 3), 0);
  assert.equal(f.sent(), 3);
});
