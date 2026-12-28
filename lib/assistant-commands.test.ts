import assert from "node:assert/strict";
import { test } from "node:test";

import { COMMANDS, matchCommands } from "./assistant-commands.ts";

test("gõ / hiện mọi lệnh được dùng, gõ tiếp thì lọc", () => {
  assert.deepEqual(matchCommands("/"), [...COMMANDS]);
  assert.deepEqual(matchCommands("/", ["help", "new"]), ["help", "new"]);
  assert.deepEqual(matchCommands("/n"), ["new"]);
  for (const c of COMMANDS) assert.deepEqual(matchCommands(` /${c.toUpperCase()} `), [c]);
});

test("bộ gõ tiếng Việt thêm dấu vẫn nhận ra lệnh", () => {
  for (const [typed, command] of [["/ád", "ads"], ["/neư", "new"], ["/fêdback", "feedback"], ["/rêvnue", "revenue"]] as const) {
    assert.deepEqual(matchCommands(typed), [command], typed);
    assert.deepEqual(matchCommands(typed.normalize("NFD")), [command], typed);
  }
});

test("gõ sai lệnh thì rỗng, câu hỏi thường thì null", () => {
  assert.deepEqual(matchCommands("/xyz"), []);
  assert.deepEqual(matchCommands("/news"), []);
  for (const q of ["", "doanh thu / tháng", "/new là gì", "nút xoá ở đâu"]) assert.equal(matchCommands(q), null, q);
});
