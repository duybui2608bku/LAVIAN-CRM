import assert from "node:assert/strict";
import { test } from "node:test";

import { groupBy } from "./group-by.ts";

test("gom theo khoá, giữ thứ tự nhóm + phần tử, khoá null là 1 nhóm riêng", () => {
  const list = [{ k: "b", n: 1 }, { k: null, n: 2 }, { k: "b", n: 3 }, { k: "a", n: 4 }];
  assert.deepEqual([...groupBy(list, (x) => x.k)].map(([k, g]) => [k, g.map((x) => x.n)]), [["b", [1, 3]], [null, [2]], ["a", [4]]]);
  assert.equal(groupBy([], (x) => x).size, 0);
});
