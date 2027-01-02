import assert from "node:assert/strict";
import { test } from "node:test";

import { canEnter, canOpenPath, visibleMenu, type Viewer } from "./menu.ts";
import { validExtra } from "../types/user.ts";
import { ALL_PERMISSIONS, effectivePermissions, homePath, type Permission } from "./permissions.ts";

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

test("mỗi bộ phận chỉ thấy trang của mình", () => {
  assert.deepEqual(keys(viewer("telesales")), ["customers", "potential", "bookings", "smaxReport", "performance", "care", "services", ...SHARED]);
  assert.deepEqual(keys(viewer("sales")), ["appointments", "cards", "salesReport", "upsells", ...SHARED]);
  assert.deepEqual(keys(viewer("sales_leader")), ["customers", "appointments", "cards", "salesReport", "upsells", "services", ...SHARED]);
  assert.deepEqual(keys(viewer("technician")), ["tour", "upsells", ...SHARED]);
  assert.deepEqual(keys(viewer("technician_leader")), ["tour", "upsells", "masterReport", ...SHARED]);
  assert.deepEqual(keys(viewer("customer_care")), ["care", ...SHARED]);
  assert.deepEqual(keys(viewer("telesales_leader")), ["customers", "potential", "bookings", "smaxReport", "performance", "telesales", "appointments", "cards", "tour", "upsells",
    "care", "services", "documents", "leave", "leaveCalendar", "leaveApprovals", "feedback"]);
});

test("kiêm nhiệm Chăm sóc khách hàng: Sales thấy thêm menu, vẫn giữ trang của Sales", () => {
  const permissions = effectivePermissions("user", [...DEPTS.sales, ...DEPTS.customer_care]);
  const v: Viewer = { role: "user", department: "sales", extra_department: "customer_care", permissions };
  assert.deepEqual(keys(v), ["appointments", "cards", "salesReport", "upsells", "care", ...SHARED]);
  assert.equal(canEnter("/care/cards", v), true);
  assert.equal(validExtra("sales", "customer_care"), "customer_care");
  assert.equal(validExtra("customer_care", "customer_care"), null); // trùng bộ phận chính
  assert.equal(validExtra(null, "customer_care"), null);
  assert.equal(validExtra("telesales", "sales"), null); // còn luật riêng, chưa cho kiêm
});

test("không phải quản trị viên: không có nhóm Quản trị; mục con đứng riêng có tên rõ", () => {
  for (const d of Object.keys(DEPTS)) assert.deepEqual(visibleMenu(viewer(d)).admin, []);
  assert.equal(visibleMenu(viewer("sales")).main.find((i) => i.key === "upsells")?.label, "upsellHistory");
});

test("quản trị viên thấy đủ 2 nhóm", () => {
  const { main, admin } = visibleMenu({ role: "admin", department: null, permissions: ALL_PERMISSIONS });
  assert.equal(main.length, 7);
  assert.deepEqual(admin.map((i) => i.key), ["reports", "finance", "marketing", "ratings", "users", "services", "vouchers"]);
  // Báo cáo từng bộ phận nằm cuối menu của bộ phận đó; "Báo cáo" chỉ còn trang tổng.
  assert.deepEqual(admin[0].children, []);
  for (const [parent, report] of [["customers", "telesales"], ["appointments", "salesReport"], ["tour", "masterReport"]])
    assert.equal(main.find((i) => i.key === parent)?.children.at(-1)?.key, report);
  assert.deepEqual(main.at(-1)?.children, []); // Câu hỏi trợ lý ẩn khỏi menu
});

test("gõ thẳng địa chỉ: cùng luật với menu", () => {
  const sales = viewer("sales");
  for (const p of ["/cards", "/cards/report", "/upsells", "/documents/abc"]) assert.equal(canOpenPath(p, sales), true, p);
  for (const p of ["/customers", "/tour", "/reports", "/finance", "/finance/expenses", "/reports/telesales", "/users", "/users/permissions", "/vouchers", "/leave/approvals", "/care/cards", "/feedback/assistant", "/ratings"])
    assert.equal(canOpenPath(p, sales), false, p);
  for (const p of ["/customers/bookings", "/customers/potential", "/customers/smax-report", "/customers/performance"]) assert.equal(canOpenPath(p, viewer("sales_leader")), false, p);
  for (const p of ["/cards/report", "/tour/report", "/reports"]) assert.equal(canOpenPath(p, viewer("telesales_leader")), false, p);
  assert.equal(canOpenPath("/tour/report", viewer("technician")), false);
  for (const d of Object.keys(DEPTS)) for (const i of visibleMenu(viewer(d)).main.flatMap((x) => [x, ...x.children])) assert.equal(canOpenPath(i.href, viewer(d)), true);
});

test("trang chủ luôn mở được (không chuyển hướng vòng)", () => {
  for (const d of Object.keys(DEPTS)) assert.equal(canOpenPath(homePath(DEPTS[d])!, viewer(d)), true);
  assert.equal(canOpenPath("/", viewer("sales")), true);
});

test("cổng của trang: luật menu + quyền xem module, quản trị viên vào mọi trang", () => {
  const admin: Viewer = { role: "admin", department: null, permissions: ALL_PERMISSIONS };
  for (const p of ["/", "/users/permissions", "/cards/report", "/care/cards"]) assert.equal(canEnter(p, admin), true, p);
  // Trang con của module không có quyền xem: đủ luật menu vẫn bị chặn.
  assert.equal(canEnter("/customers/bookings", { role: "user", department: "telesales", permissions: ["customers.edit"] }), false);
  for (const p of ["/customers", "/tour", "/users", "/vouchers"]) assert.equal(canEnter(p, viewer("sales")), false, p);
  for (const p of ["/", "/cards", "/upsells", "/documents", "/leave"]) assert.equal(canEnter(p, viewer("sales")), true, p);
  // Trang chủ và mọi mục đang thấy trong menu đều mở được (không chuyển hướng vòng).
  for (const d of Object.keys(DEPTS)) {
    assert.equal(canEnter(homePath(DEPTS[d])!, viewer(d)), true, d);
    for (const i of visibleMenu(viewer(d)).main.flatMap((x) => [x, ...x.children])) assert.equal(canEnter(i.href, viewer(d)), true, `${d} ${i.href}`);
  }
});
