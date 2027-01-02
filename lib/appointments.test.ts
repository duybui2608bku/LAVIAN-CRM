import assert from "node:assert/strict";
import { test } from "node:test";
import {
  appointmentStats, depositStats, statsByCustomerType, canConfirmShowUp, canSetVisitStatus, validateVisitStatus, appointmentPatchSchema, nearestByCustomer, newCustomerAppointmentIds, salesNotesOf, shownVisitStatus, matchesVisitStatus, BOOKING_STATUS_VALUES, NO_PURCHASE_REASON_VALUES, VISIT_STATUS_VALUES,
} from "./appointments.ts";
import { ARRIVED_STATUSES } from "./kpi.ts";

test("lý do không mua nằm chung ghi chú Sales, xếp theo giờ ghi", () => {
  const note = (id: string, at: string) => ({ id, title: null, text: id, at, by: null, by_id: "s1" });
  const a = {
    scheduled_at: "2026-12-25T03:00:00+00:00", visit_status: "no_purchase" as const, no_purchase_reason: "thinking" as const, no_purchase_note: "hỏi chồng",
    no_purchase_log: { at: "2026-12-25T05:00:00+00:00", by_id: "s2" }, sales_notes: [note("cũ", "2026-12-25T04:00:00Z"), note("mới", "2026-12-25T06:00:00Z")],
  };
  const notes = salesNotesOf(a, (r) => `[${r}]`);
  assert.deepEqual(notes.map((n) => n.text), ["cũ", "[thinking] · hỏi chồng", "mới"]);
  assert.deepEqual([notes[1].id, notes[1].by_id], [undefined, "s2"]);
  assert.equal(salesNotesOf({ ...a, visit_status: "arrived" }, String), a.sales_notes);
});

test("appointment edits validate dates, IDs and whitelist; no tour fields", () => {
  for (const patch of [{}, { scheduled_at: "tomorrow" }, { scheduled_at: "2026-10-31" },
    { staff_id: "invalid" }, { checked_in: true }, { service_ids: [] },
    { customer_id: "another" }, { payment_method: "cash" }, { service_detail: "new" }]) {
    assert.equal(appointmentPatchSchema.safeParse(patch).success, false);
  }
  assert.deepEqual(appointmentPatchSchema.parse({ scheduled_at: "2026-10-31T10:00:00+07:00" }),
    { scheduled_at: "2026-10-31T10:00:00+07:00" });
  // Ghi chú không sửa qua patch (thêm từng ghi chú vào timeline).
  assert.equal(appointmentPatchSchema.safeParse({ note: "hello" }).success, false);
  assert.equal(appointmentPatchSchema.safeParse({ staff_id: null, visit_status: "waiting" }).success, true);
});

test("Master: uuid/null; tiền không sửa ở lịch hẹn (chỉ ở thẻ)", () => {
  const id = "b102ac72-d890-479b-a51b-126494cf73ac";
  assert.deepEqual(appointmentPatchSchema.parse({ technician_id: id }), { technician_id: id });
  assert.deepEqual(appointmentPatchSchema.parse({ technician_id: null }), { technician_id: null });
  for (const patch of [{ technician_id: "invalid" }, { bill_amount: 3500000 }, { paid_amount: 0 }]) {
    assert.equal(appointmentPatchSchema.safeParse(patch).success, false);
  }
});

test("trạng thái xác nhận lịch: 4 giá trị, khớp BOOKING_STATUSES, từ chối boolean cũ", async () => {
  const { BOOKING_STATUSES } = await import("../types/appointment.ts");
  assert.deepEqual([...BOOKING_STATUS_VALUES], [...BOOKING_STATUSES]);
  for (const v of BOOKING_STATUSES) {
    assert.deepEqual(appointmentPatchSchema.parse({ booking_confirm: v }), { booking_confirm: v });
  }
  for (const v of [true, false, "unconfirmed", "", null]) {
    assert.equal(appointmentPatchSchema.safeParse({ booking_confirm: v }).success, false);
  }
});

test("Status lịch hẹn: 7 giá trị khớp VISIT_STATUSES, từ chối giá trị lạ", async () => {
  const { NO_PURCHASE_REASONS, VISIT_STATUSES } = await import("../types/appointment.ts");
  assert.deepEqual([...VISIT_STATUS_VALUES], [...VISIT_STATUSES]);
  assert.deepEqual([...NO_PURCHASE_REASON_VALUES], [...NO_PURCHASE_REASONS]);
  for (const v of VISIT_STATUSES) assert.deepEqual(appointmentPatchSchema.parse({ visit_status: v }), { visit_status: v });
  for (const v of ["show_up", "", null, true]) assert.equal(appointmentPatchSchema.safeParse({ visit_status: v }).success, false);
});

test("nearestByCustomer: lịch sắp tới sớm nhất, không có thì lịch đã qua gần nhất", () => {
  const now = Date.parse("2026-11-19T10:00:00Z");
  const appt = (customer_id: string, scheduled_at: string) => ({ customer_id, scheduled_at });
  const map = nearestByCustomer([
    appt("a", "2026-11-10T10:00:00Z"), appt("a", "2026-11-25T10:00:00Z"), appt("a", "2026-11-20T10:00:00Z"),
    appt("b", "2026-11-01T10:00:00Z"), appt("b", "2026-11-18T10:00:00Z"),
  ], now);
  assert.equal(map.get("a")?.scheduled_at, "2026-11-20T10:00:00Z");
  assert.equal(map.get("b")?.scheduled_at, "2026-11-18T10:00:00Z");
  assert.equal(map.get("c"), undefined);
});

test("nhóm dịch vụ: mã service_groups, bỏ trùng, từ chối giá trị lạ", () => {
  assert.deepEqual(appointmentPatchSchema.parse({ service_categories: ["alis", "bibir", "alis"] }), { service_categories: ["alis", "bibir"] });
  assert.deepEqual(appointmentPatchSchema.parse({ service_categories: [] }), { service_categories: [] });
  for (const v of [["Shading"], ["a b"], "alis", null]) {
    assert.equal(appointmentPatchSchema.safeParse({ service_categories: v }).success, false);
  }
});

test("Clinic confirmation (Show-up): chỉ Sales + admin", () => {
  assert.equal(canConfirmShowUp({ role: "user", department: "sales" }), true);
  assert.equal(canConfirmShowUp({ role: "admin", department: null }), true);
  assert.equal(canConfirmShowUp({ role: "user", department: "telesales" }), false);
  assert.equal(canConfirmShowUp(null), false);
});

test("khách mới: chưa có lịch đã đến nào sớm hơn lịch này", () => {
  const appt = (id: string, customer_id: string, scheduled_at: string, visit_status: string) =>
    ({ id, customer_id, scheduled_at, visit_status });
  const ids = newCustomerAppointmentIds([
    appt("first", "a", "2026-11-18T03:00:00Z", "in_progress"), // lần đầu đến → mới
    appt("old1", "b", "2026-11-10T03:00:00Z", "done"), // lần đến đầu của b → mới
    appt("retouch", "b", "2026-11-18T08:00:00Z", "done"), // đã đến trước đó → cũ
    appt("upcoming", "b", "2026-11-25T08:00:00Z", "waiting"), // → cũ
    appt("missed", "c", "2026-11-10T03:00:00Z", "rescheduled"), // không đến
    appt("again", "c", "2026-11-18T03:00:00Z", "waiting"), // chưa từng đến → vẫn mới
  ]);
  assert.deepEqual([...ids].sort(), ["again", "first", "missed", "old1"]);
});

test("Đã đến + lịch có thẻ → hiện Đã mua; trạng thái khác giữ nguyên", () => {
  assert.equal(shownVisitStatus({ visit_status: "arrived", has_card: true }), "purchased");
  assert.equal(shownVisitStatus({ visit_status: "arrived", has_card: false }), "arrived");
  assert.equal(shownVisitStatus({ visit_status: "arrived" }), "arrived");
  for (const s of ["in_progress", "done"] as const) assert.equal(shownVisitStatus({ visit_status: s, has_card: true }), s);
});

test("Đã mua vẫn là khách đã đến: lọc Đã đến gồm cả Đã mua, số khách đến không giảm", () => {
  const bought = { visit_status: "arrived" as const, has_card: true }, came = { visit_status: "arrived" as const, has_card: false };
  assert.deepEqual([bought, came].map((a) => matchesVisitStatus(a, "arrived")), [true, true]);
  assert.deepEqual([bought, came].map((a) => matchesVisitStatus(a, "purchased")), [true, false]);
  assert.equal(matchesVisitStatus({ visit_status: "in_progress", has_card: true }, "purchased"), false);
  assert.equal(appointmentStats([bought, came], () => null).arrived, 2);
});

test("ARRIVED_STATUSES là tập con của VISIT_STATUSES", async () => {
  const { VISIT_STATUSES } = await import("../types/appointment.ts");
  for (const s of ARRIVED_STATUSES) assert.ok((VISIT_STATUSES as readonly string[]).includes(s));
});

test("Số liệu Sales Management: đếm theo Status + cộng tiền thẻ (công nợ âm không trừ)", () => {
  const money: Record<string, { value: number; upsale: number; collected: number; due: number }> = {
    a: { value: 3_500_000, upsale: 1_000_000, collected: 2_500_000, due: 1_000_000 },
    b: { value: 2_000_000, upsale: 0, collected: 2_300_000, due: -300_000 },
  };
  const row = (id: string, visit_status: string) => ({ id, visit_status });
  const s = appointmentStats([
    row("a", "done"), row("b", "in_progress"), row("c", "arrived"),
    row("d", "cancelled"), row("e", "rescheduled"), row("f", "waiting"),
  ], (r) => money[r.id]);
  assert.deepEqual(s, { total: 6, arrived: 3, cancelled: 1, rescheduled: 1, waiting: 1, purchases: 2, bill: 5_500_000, upsale: 1_000_000, paid: 4_500_000, due: 1_000_000, avgOrder: 2_750_000 });
  assert.equal(s.bill - s.paid, s.due); // Doanh số − Doanh thu = Công nợ, kể cả khi có thẻ phải trả lại khách
  assert.equal(appointmentStats([row("f", "waiting")], () => null).avgOrder, null); // chưa ai mua
});

test("Khách cọc: khách có 2 lịch chỉ đếm 1 lần", () => {
  const deposits: Record<string, number | null> = { a: 500_000, b: 0, c: null, d: 200_000 };
  assert.deepEqual(depositStats(["a", "a", "b", "c", "d", "x"].map((customer_id) => ({ customer_id })), (id) => deposits[id]), { customers: 2, amount: 700_000 });
});

test("Số liệu tách khách mới và khách cũ: hai phần cộng lại bằng tổng", () => {
  const row = (id: string, visit_status: string) => ({ id, visit_status });
  const card = { value: 1_000_000, upsale: 0, collected: 1_000_000, due: 0 };
  const { all, fresh, old } = statsByCustomerType(
    [row("n1", "arrived"), row("n2", "rescheduled"), row("o1", "done"), row("o2", "waiting")],
    new Set(["n1", "n2"]), (r) => (r.id === "n1" ? { ...card, value: 3_000_000 } : r.id === "o1" ? card : null));
  assert.deepEqual([fresh.total, fresh.arrived, fresh.rescheduled, fresh.bill], [2, 1, 1, 3_000_000]);
  assert.deepEqual([old.total, old.arrived, old.waiting, old.bill], [2, 1, 1, 1_000_000]);
  assert.deepEqual([all.total, all.bill, all.avgOrder], [4, 4_000_000, 2_000_000]);
});

test("Master chỉ được chọn Đã thực hiện; Sales/admin mọi trạng thái", () => {
  const master = { role: "user", department: "technician" };
  assert.equal(canSetVisitStatus(master, "done"), true);
  assert.equal(canSetVisitStatus(master, "in_progress"), false);
  assert.equal(canSetVisitStatus({ role: "user", department: "sales" }, "in_progress"), true);
  assert.equal(canSetVisitStatus({ role: "admin", department: null }, "cancelled"), true);
  assert.equal(canSetVisitStatus({ role: "user", department: "telesales" }, "done"), false);
});

test("Quy tắc E3: Master/Sales theo trạng thái", () => {
  const cur = { visit_status: "arrived", technician_id: null, sales_id: null };
  assert.deepEqual(validateVisitStatus({ visit_status: "done" }, cur), { code: "doneNeedsMaster", field: "technician_id" });
  assert.equal(validateVisitStatus({ visit_status: "done", technician_id: "m" }, cur), null);
  assert.deepEqual(validateVisitStatus({ visit_status: "in_progress" }, cur), { code: "inProgressNeedsStaff", field: "technician_id" });
  assert.equal(validateVisitStatus({ visit_status: "in_progress", sales_id: "s" }, cur), null);
  // Đã đến không mua: cần lý do, lý do Khác cần chi tiết.
  assert.equal(validateVisitStatus({ visit_status: "no_purchase" }, cur)?.code, "noPurchaseNeedsReason");
  assert.equal(validateVisitStatus({ visit_status: "no_purchase", no_purchase_reason: "price" }, cur), null);
  assert.equal(validateVisitStatus({ visit_status: "no_purchase", no_purchase_reason: "other", no_purchase_note: " " }, cur)?.code, "otherNeedsNote");
  assert.equal(validateVisitStatus({ no_purchase_reason: null }, { ...cur, visit_status: "no_purchase", no_purchase_reason: "price" })?.code, "noPurchaseNeedsReason");
  // Lịch cũ vi phạm vẫn sửa được trường không liên quan.
  assert.equal(validateVisitStatus({ scheduled_at: "x" } as never, { ...cur, visit_status: "done" }), null);
  // Gỡ Master khỏi lịch Đã thực hiện → lỗi.
  assert.deepEqual(validateVisitStatus({ technician_id: null }, { ...cur, visit_status: "done", technician_id: "m" })?.code, "doneNeedsMaster");
  // Sales bắt buộc: không gỡ Sales đã chọn; lịch mới / chưa có Sales thì không chặn ở đây.
  assert.deepEqual(validateVisitStatus({ sales_id: null }, { ...cur, sales_id: "s" }), { code: "salesRequired", field: "sales_id" });
  assert.equal(validateVisitStatus({ sales_id: null }, cur), null);
  assert.equal(validateVisitStatus({ sales_id: "s2" }, { ...cur, sales_id: "s" }), null);
});
