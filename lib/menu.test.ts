import assert from "node:assert/strict";
import { test } from "node:test";

import { canOpenPath, SALES_REPORT_HIDDEN, visibleMenu, type Viewer } from "./menu.ts";
import { ALL_PERMISSIONS, homePath, type Permission } from "./permissions.ts";

// Quyền đang cấp trên DB thật (department_permissions, 17/12/2026).
const DEPTS: Record<string, Permission[]> = {
  telesales: ["appointments.edit", "care.edit", "care.view", "customers.edit", "customers.view", "services.view"],
  telesales_leader: ["customers.view", "customers.edit", "customers.delete", "appointments.view", "appointments.edit", "cards.view",
    "cards.edit", "tour.view", "services.view", "telesales.view", "care.view", "care.edit"],
  sales: ["appointments.view", "appointments.edit", "appointments.delete", "cards.view", "cards.edit"],
  sales_leader: ["customers.view", "appointments.view", "appointments.edit", "appointments.delete", "cards.view", "cards.edit", "services.view"],
  technician: ["tour.view", "tour.edit", "tour.upsell"],
  technician_leader: ["tour.view", "tour.edit", "tour.delete", "tour.upsell"],
  customer_care: ["appointments.edit", "care.edit", "care.view"],
};
const viewer = (department: string): Viewer => ({ role: "user", department, permissions: DEPTS[department] });
const keys = (v: Viewer) => visibleMenu(v).main.flatMap((i) => [i.group ? `[${i.key}]` : i.key, ...i.children.map((c) => c.key)]);
const SHARED = ["documents", "leave", "leaveCalendar", "feedback"];
/** Báo cáo Sales đang tạm ẩn (lib/menu.ts `SALES_REPORT_HIDDEN`). */
const SR = SALES_REPORT_HIDDEN ? [] : ["salesReport"];

test("mỗi bộ phận chỉ thấy trang của mình", () => {
  assert.deepEqual(keys(viewer("telesales")), ["customers", "potential", "bookings", "smaxReport", "care", "services", ...SHARED]);
  assert.deepEqual(keys(viewer("sales")), ["appointments", "cards", "upsells", ...SR, ...SHARED]);
  assert.deepEqual(keys(viewer("sales_leader")), ["customers", "appointments", "cards", "upsells", ...SR, "services", ...SHARED]);
  assert.deepEqual(keys(viewer("technician")), ["tour", "upsells", ...SHARED]);
  assert.deepEqual(keys(viewer("technician_leader")), ["tour", "upsells", ...SHARED]);
  assert.deepEqual(keys(viewer("customer_care")), ["care", ...SHARED]);
  assert.deepEqual(keys(viewer("telesales_leader")), ["customers", "potential", "bookings", "bookingCheck", "smaxReport", "appointments", "cards", "tour", "upsells",
    "care", "telesales", "services", "documents", "leave", "leaveCalendar", "leaveApprovals", "feedback"]);
});

test("không phải quản trị viên: không có nhóm Quản trị; mục con đứng riêng có tên rõ", () => {
  for (const d of Object.keys(DEPTS)) assert.deepEqual(visibleMenu(viewer(d)).admin, []);
  assert.equal(visibleMenu(viewer("sales")).main.find((i) => i.key === "upsells")?.label, "upsellHistory");
});

test("quản trị viên thấy đủ 2 nhóm", () => {
  const { main, admin } = visibleMenu({ role: "admin", department: null, permissions: ALL_PERMISSIONS });
  assert.equal(main.length, 7);
  assert.deepEqual(admin.map((i) => i.key), ["reports", "marketing", "users", "services", "vouchers"]);
  assert.deepEqual(admin[0].children.map((c) => c.key), ["telesales", ...SR]);
});

test("gõ thẳng địa chỉ: cùng luật với menu", () => {
  const sales = viewer("sales");
  for (const p of ["/cards", "/upsells", "/documents/abc"]) assert.equal(canOpenPath(p, sales), true, p);
  assert.equal(canOpenPath("/cards/report", sales), !SALES_REPORT_HIDDEN);
  for (const p of ["/customers", "/tour", "/reports", "/reports/telesales", "/users", "/users/permissions", "/vouchers", "/leave/approvals", "/care/cards"])
    assert.equal(canOpenPath(p, sales), false, p);
  for (const p of ["/customers/bookings", "/customers/potential", "/customers/smax-report"]) assert.equal(canOpenPath(p, viewer("sales_leader")), false, p);
  for (const d of Object.keys(DEPTS)) assert.equal(canOpenPath("/customers/booking-check", viewer(d)), d === "telesales_leader", d);
  for (const p of ["/cards/report", "/reports"]) assert.equal(canOpenPath(p, viewer("telesales_leader")), false, p);
  for (const d of Object.keys(DEPTS)) for (const i of visibleMenu(viewer(d)).main.flatMap((x) => [x, ...x.children])) assert.equal(canOpenPath(i.href, viewer(d)), true);
});

test("trang chủ luôn mở được (không chuyển hướng vòng)", () => {
  for (const d of Object.keys(DEPTS)) assert.equal(canOpenPath(homePath(DEPTS[d])!, viewer(d)), true);
  assert.equal(canOpenPath("/", viewer("sales")), true);
});
