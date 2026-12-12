// Self-check: `node --test lib/customer-files.test.ts` (Node ≥ 23).
import assert from "node:assert/strict";
import { test } from "node:test";
import { canViewFile, isCustomerFile, parseFileUrl } from "./customer-files.ts";

const name = "0b7e6a52-3c1d-4f7a-9a51-2f6f2f0c9d11.jpg";
const user = (department: string | null, permissions: string[], over = {}) =>
  ({ status: "active", role: "user", department, permissions, ...over });
const master = user("technician", ["tour.view", "tour.edit", "tour.upsell"]);
const telesales = user("telesales", ["customers.view", "customers.edit", "appointments.edit"]);
const sales = user("sales", ["appointments.view", "cards.view", "cards.edit"]);

test("parseFileUrl: chỉ nhận đúng dạng, không lọt đường dẫn lạ", () => {
  assert.deepEqual(parseFileUrl(`/api/files/tour/${name}`), { kind: "tour", path: `tour/${name}` });
  for (const bad of [`/api/files/other/${name}`, `/api/files/tour/../payment/${name}`, `/api/files/tour/${name}?x=1`,
    "/api/files/tour/a.jpg", `/api/files/tour/${name.replace(".jpg", ".svg")}`, `https://x.com/api/files/tour/${name}`])
    assert.equal(parseFileUrl(bad), null, bad);
});

test("isCustomerFile: đúng loại hoặc ảnh CDN cũ; chặn link ngoài", () => {
  assert.equal(isCustomerFile("tour")(`/api/files/tour/${name}`), true);
  assert.equal(isCustomerFile("tour")(`/api/files/payment/${name}`), false);
  assert.equal(isCustomerFile("tour")("https://i.ibytecdn.org/a/b.jpg"), true);
  for (const bad of ["https://evil.com/a.jpg", "https://i.ibytecdn.org.evil.com/a.jpg", "javascript:alert(1)", ""])
    assert.equal(isCustomerFile("tour")(bad), false, bad);
});

test("canViewFile: theo bộ phận", () => {
  assert.equal(canViewFile("tour", master), true);
  assert.equal(canViewFile("payment", master), false);
  assert.equal(canViewFile("deposit", master), false);
  assert.equal(canViewFile("deposit", telesales), true);
  assert.equal(canViewFile("payment", telesales), false);
  assert.equal(canViewFile("tour", telesales), false);
  for (const kind of ["tour", "deposit", "payment"] as const) assert.equal(canViewFile(kind, sales), true);
});

test("canViewFile: chưa đăng nhập / bị khoá / chờ duyệt → không xem gì", () => {
  assert.equal(canViewFile("tour", null), false);
  for (const status of ["banned", "pending"])
    assert.equal(canViewFile("tour", user("sales", ["cards.view"], { status, role: "admin" })), false);
});
