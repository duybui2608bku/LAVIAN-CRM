import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";

// Proxy không kiểm quyền nữa → trang nào quên gọi openPage là ai đăng nhập cũng mở được, kể cả tài khoản bị khoá.
const ROOT = join(import.meta.dirname, "..", "app", "(app)");
// Trang chỉ chuyển hướng / phần thân nằm ở file khác.
const REDIRECT_ONLY = ["care", "customers/journey"];
const BODY: Record<string, string> = { customers: "customers/customers-view.tsx" };

test("mọi trang trong app/(app) gọi openPage với đúng đường dẫn của mình", () => {
  const pages = readdirSync(ROOT, { recursive: true, encoding: "utf8" }).filter((f) => /(^|[\\/])page\.tsx$/.test(f));
  assert.ok(pages.length > 20);
  for (const file of pages) {
    const route = dirname(file).replaceAll("\\", "/").replace(/^\.$/, "");
    if (REDIRECT_ONLY.includes(route)) continue;
    const path = /openPage\("([^"]+)"\)/.exec(readFileSync(join(ROOT, BODY[route] ?? file), "utf8"))?.[1];
    assert.ok(path, `/${route}: thiếu openPage`);
    // Trang tài liệu con dùng chung quyền của /documents.
    assert.equal(path, route.startsWith("documents") ? "/documents" : `/${route}`);
  }
});
