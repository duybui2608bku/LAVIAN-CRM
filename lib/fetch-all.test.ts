import assert from "node:assert/strict";
import { test } from "node:test";

import { fetchAll } from "./supabase/fetch-all.ts";

const read = async (total: number) => {
  let calls = 0;
  const rows = await fetchAll<number>(async (from, to) => {
    calls++;
    return { data: Array.from({ length: Math.max(0, Math.min(total, to + 1) - from) }, (_, i) => from + i), error: null };
  });
  return { rows, calls };
};

test("fetchAll: đọc đủ, đúng thứ tự, ít lô rỗng", async () => {
  for (const [total, max] of [[0, 1], [999, 1], [1000, 3], [1005, 3], [2999, 3], [3000, 8], [9885, 13]] as const) {
    const { rows, calls } = await read(total);
    assert.deepEqual(rows, Array.from({ length: total }, (_, i) => i), `${total} dòng`);
    assert.equal(calls, max, `${total} dòng: số request`);
  }
});
