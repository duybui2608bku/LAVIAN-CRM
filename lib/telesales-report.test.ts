import assert from "node:assert/strict";
import { test } from "node:test";

import { confirmStatus, vnDay } from "./kpi.ts";
import {
  bookingBreakdown,
  buildTelesalesReport,
  hasActivity,
  staffTotals,
  comparableStaff,
  withData,
  type TelesalesAppointment,
  type TelesalesStaff,
} from "./telesales-report.ts";

// Kỳ đang xem 13–14/11, kỳ trước 11–12/11. Giờ VN = UTC+7: "2026-11-12T17:00:00Z" = 00:00 ngày 13 VN.
const RANGE = { from: "2026-11-13", to: "2026-11-14", prev: { from: "2026-11-11", to: "2026-11-12" } };
const A = "aaaaaaaa-0000-0000-0000-000000000001";
const B = "bbbbbbbb-0000-0000-0000-000000000002";
const OUTSIDER = "cccccccc-0000-0000-0000-000000000003";
const STAFF: TelesalesStaff[] = [
  { id: A, user_name: "Bulan", avatar_url: null },
  { id: B, user_name: "Ratih", avatar_url: null },
];

let seq = 0;
function appt(p: Partial<TelesalesAppointment> & { created_at: string; scheduled_at: string }): TelesalesAppointment {
  return {
    id: `id-${++seq}`,
    booking_confirm: "pending",
    visit_status: "waiting",
    staff_id: A,
    customer: { created_at: "2026-10-01T00:00:00Z", source: "instagrams" },
    ...p,
  };
}

test("vnDay: ranh giới 17:00 UTC", () => {
  assert.equal(vnDay("2026-11-12T16:59:59Z"), "2026-11-12");
  assert.equal(vnDay("2026-11-12T17:00:00Z"), "2026-11-13");
  assert.equal(vnDay("2026-11-13T09:00:00+07:00"), "2026-11-13");
});

test("khách đã đến tính là Đã xác nhận dù Telesales chưa bấm xác nhận", () => {
  for (const visit_status of ["arrived", "in_progress", "done"]) {
    assert.equal(confirmStatus({ booking_confirm: "pending", visit_status }), "confirmed");
  }
  assert.equal(confirmStatus({ booking_confirm: "pending", visit_status: "waiting" }), "pending");
  assert.equal(confirmStatus({ booking_confirm: "confirmed", visit_status: "cancelled" }), "cancelled");
});

test("thẻ số liệu: booking theo ngày tạo, khách đến theo ngày hẹn, trạng thái xác nhận", () => {
  const appointments = [
    // Tạo 00:00 VN ngày 13 → thuộc kỳ; khách mới tạo cùng kỳ → Booking mới; đã xác nhận.
    appt({ created_at: "2026-11-12T17:00:00Z", scheduled_at: "2026-11-20T03:00:00Z", booking_confirm: "confirmed",
      customer: { created_at: "2026-11-12T18:00:00Z", source: "whatsapp" } }),
    // Tạo 23:59 VN ngày 12 → kỳ TRƯỚC; hẹn ngày 14, đã đến → Khách đến kỳ này.
    appt({ created_at: "2026-11-12T16:59:00Z", scheduled_at: "2026-11-14T03:00:00Z", visit_status: "arrived" }),
    // Tạo trong kỳ, khách cũ, hủy.
    appt({ created_at: "2026-11-14T02:00:00Z", scheduled_at: "2026-11-25T03:00:00Z", visit_status: "cancelled", staff_id: B }),
    // Tạo trong kỳ, đổi lịch; hẹn trong kỳ nhưng chưa đến; người ngoài danh sách.
    appt({ created_at: "2026-11-13T02:00:00Z", scheduled_at: "2026-11-14T08:00:00Z", visit_status: "rescheduled",
      staff_id: OUTSIDER, customer: { created_at: "2026-11-01T00:00:00Z", source: null } }),
    // Ngoài cả 2 kỳ.
    appt({ created_at: "2026-11-15T02:00:00Z", scheduled_at: "2026-11-15T03:00:00Z", visit_status: "arrived" }),
  ];
  const fb = new Map([["2026-11-11", 5], ["2026-11-12", 7], ["2026-11-13", 10], ["2026-11-14", 20], ["2026-11-15", 99]]);
  const r = buildTelesalesReport({ ...RANGE, appointments, fb, staff: STAFF, sold: new Set() });

  assert.deepEqual(r.cur, {
    messages: 30, bookings: 3, newBookings: 1, confirmed: 1, cancelled: 1, rescheduled: 1, scheduled: 2, arrived: 1, arrivedSameDay: 0,
  });
  assert.deepEqual(r.prev, {
    messages: 12, bookings: 1, newBookings: 0, confirmed: 1, cancelled: 0, rescheduled: 0, scheduled: 0, arrived: 0, arrivedSameDay: 0,
  });
  assert.deepEqual(r.days, [
    { date: "2026-11-13", bookings: 2, newBookings: 1, arrived: 0 },
    { date: "2026-11-14", bookings: 1, newBookings: 0, arrived: 1 },
  ]);
  assert.deepEqual(r.sources, { instagrams: 1, whatsapp: 1, other: 1 });
});

test("FB lỗi → tin nhắn null; lịch trùng id chỉ đếm 1 lần", () => {
  const one = appt({ created_at: "2026-11-13T02:00:00Z", scheduled_at: "2026-11-13T05:00:00Z", visit_status: "arrived" });
  const r = buildTelesalesReport({ ...RANGE, appointments: [one, { ...one }], fb: null, staff: STAFF, sold: new Set() });
  assert.equal(r.cur.messages, null);
  assert.equal(r.prev.messages, null);
  assert.equal(r.cur.bookings, 1);
  assert.equal(r.cur.arrived, 1);
  assert.equal(r.staff[0].bookings, 1);
});

test("hiệu suất nhân viên: Data theo tag SMAX, đặt lịch mới, tổng; bỏ lịch chưa gán / người ngoài", () => {
  const appointments = [
    appt({ created_at: "2026-11-13T02:00:00Z", scheduled_at: "2026-11-13T05:00:00Z", visit_status: "arrived" }),
    // Khách tạo trong kỳ → đặt lịch mới của A.
    appt({ created_at: "2026-11-13T03:00:00Z", scheduled_at: "2026-11-20T05:00:00Z",
      customer: { created_at: "2026-11-13T02:30:00Z", source: "whatsapp" } }),
    appt({ created_at: "2026-11-14T03:00:00Z", scheduled_at: "2026-11-14T05:00:00Z", staff_id: B }),
    appt({ created_at: "2026-11-14T04:00:00Z", scheduled_at: "2026-11-14T06:00:00Z", staff_id: null, visit_status: "arrived" }),
    appt({ created_at: "2026-11-14T05:00:00Z", scheduled_at: "2026-11-30T06:00:00Z", staff_id: OUTSIDER }),
  ];
  const r = buildTelesalesReport({ ...RANGE, appointments, fb: null, staff: STAFF, sold: new Set() });

  // Tag của người ngoài bảng (Zila) bị bỏ qua; Ratih chưa có trong số trả về → null (không phải 0).
  const rows = withData(r.staff, { bulan: { data: 20, followUp: 8 }, zila: { data: 51, followUp: 9 } });
  assert.deepEqual(rows, [
    { id: A, name: "Bulan", avatar_url: null, bookings: 2, newBookings: 1, scheduled: 1, arrived: 1, arrivedSameDay: 1, bought: 0, cancelled: 0, rescheduled: 0, waiting: 0, data: 20, followUp: 8 },
    { id: B, name: "Ratih", avatar_url: null, bookings: 1, newBookings: 0, scheduled: 1, arrived: 0, arrivedSameDay: 0, bought: 0, cancelled: 0, rescheduled: 0, waiting: 1, data: null, followUp: null },
  ]);

  // 2 lịch chưa gán / người ngoài vẫn tính ở thẻ Booking, không vào tổng bảng.
  assert.deepEqual(staffTotals(rows), {
    data: 20, followUp: 8, tagged: { bookings: 2, newBookings: 1, scheduled: 1, arrived: 1, arrivedSameDay: 1, bought: 0, cancelled: 0, rescheduled: 0, waiting: 0 },
    bookings: 3, newBookings: 1, scheduled: 2, arrived: 1, arrivedSameDay: 1, bought: 0, cancelled: 0, rescheduled: 0, waiting: 1,
  });
  assert.equal(r.cur.bookings, 5);
  assert.equal(r.cur.arrived, 2);
});

test("kết quả lịch hẹn: mỗi lịch đúng 1 cột; Khách mua chỉ tính lịch đã đến có thẻ", () => {
  const at = { created_at: "2026-11-13T02:00:00Z", scheduled_at: "2026-11-13T05:00:00Z" };
  const statuses = ["arrived", "in_progress", "done", "no_purchase", "cancelled", "rescheduled", "rescheduled", "waiting"];
  const appointments = [
    ...statuses.map((visit_status) => appt({ ...at, visit_status })),
    appt({ ...at, visit_status: "arrived", scheduled_at: "2026-11-15T05:00:00Z" }), // Booking trong kỳ, hẹn sau kỳ
    appt({ ...at, visit_status: "arrived", created_at: "2026-11-01T02:00:00Z" }), // Booking từ kỳ trước
  ];
  const sold = new Set([0, 1, 4, 8].map((i) => appointments[i].id)); // 4 = lịch huỷ, 8 = ngoài kỳ
  const r = buildTelesalesReport({ ...RANGE, appointments, fb: null, staff: STAFF, sold });
  const [s] = r.staff;
  assert.deepEqual([s.bookings, r.cur.scheduled, r.cur.arrived], [9, 9, 5]); // Lịch hẹn, Khách đến gồm Booking kỳ trước
  assert.deepEqual([s.scheduled, s.arrived, s.cancelled, s.rescheduled, s.waiting, s.bought], [9, 5, 1, 2, 1, 2]);
  assert.equal(s.arrived + s.cancelled + s.rescheduled + s.waiting, s.scheduled);
});

test("đến trong ngày: lịch tạo đúng ngày hẹn theo giờ VN và khách đã đến", () => {
  const day13 = "2026-11-13T05:00:00Z";
  const r = buildTelesalesReport({
    ...RANGE,
    appointments: [
      // 17:00 UTC ngày 12 = 00:00 VN ngày 13 → cùng ngày.
      appt({ created_at: "2026-11-12T17:00:00Z", scheduled_at: day13, visit_status: "done" }),
      // 16:59 UTC ngày 12 = 23:59 VN ngày 12 → đặt từ hôm trước.
      appt({ created_at: "2026-11-12T16:59:00Z", scheduled_at: day13, visit_status: "arrived" }),
      // Đặt cùng ngày nhưng chưa đến.
      appt({ created_at: "2026-11-13T02:00:00Z", scheduled_at: day13 }),
      // Cùng ngày, chưa gán nhân viên → chỉ vào thẻ số liệu.
      appt({ created_at: "2026-11-13T02:00:00Z", scheduled_at: day13, visit_status: "arrived", staff_id: null }),
    ],
    fb: null, staff: STAFF, sold: new Set(),
  });
  assert.equal(r.cur.arrived, 3);
  assert.equal(r.cur.arrivedSameDay, 2);
  assert.equal(r.staff[0].arrivedSameDay, 1);
});

test("bảng nhân viên ẩn người không có số liệu nào trong kỳ", () => {
  const zero = { id: A, name: "Bulan", avatar_url: null, bookings: 0, newBookings: 0, scheduled: 0, arrived: 0, arrivedSameDay: 0, bought: 0, cancelled: 0, rescheduled: 0, waiting: 0, data: null, followUp: null };
  assert.equal(hasActivity(zero), false);
  assert.equal(hasActivity({ ...zero, data: 0 }), false);
  assert.equal(hasActivity({ ...zero, bookings: 1 }), true);
  // Có lịch hẹn mà khách không đến, hoặc có Data mà chưa đặt được lịch: vẫn hiện (0%).
  assert.equal(hasActivity({ ...zero, scheduled: 1 }), true);
  assert.equal(hasActivity({ ...zero, data: 5 }), true);
});

test("bảng nhân viên ẩn người có số quá nhỏ so với người cao nhất", () => {
  const row = (name: string, data: number | null, bookings: number, scheduled: number) =>
    ({ id: name, name, avatar_url: null, bookings, newBookings: bookings, scheduled, arrived: 0, arrivedSameDay: 0, bought: 0, cancelled: 0, rescheduled: 0, waiting: scheduled, data, followUp: null });
  const names = (rows: ReturnType<typeof row>[]) => comparableStaff(rows).map((s) => s.name);
  const zila = row("Zila", 393, 49, 50);
  assert.deepEqual(names([zila, row("Sabil", 150, 17, 17), row("Angel", 1, 1, 1), row("Bulan", 1, 0, 0)]), ["Zila", "Sabil"]);
  // Nhiều khách mà chưa có Booking, hoặc không có tag SMAX mà nhiều Booking: vẫn hiện.
  assert.deepEqual(names([zila, row("A", 100, 0, 0), row("B", null, 20, 0)]), ["Zila", "A", "B"]);
  // Kỳ ngắn, ai cũng ít; hoặc chỉ xem số của chính mình.
  assert.deepEqual(names([row("A", 8, 3, 2), row("B", 1, 1, 0)]), ["A", "B"]);
  assert.deepEqual(names([row("Angel", 1, 1, 1)]), ["Angel"]);
});

test("SMAX lỗi / chưa tải → Data của mọi NV là null, tỉ lệ dòng Tổng không có mẫu số", () => {
  const r = buildTelesalesReport({ ...RANGE, appointments: [], fb: null, staff: STAFF, sold: new Set() });
  const rows = withData(r.staff, null);
  assert.deepEqual(rows.map((s) => s.data), [null, null]);
  assert.equal(staffTotals(rows).data, null);
});

test("kỳ dài: đủ ngày, qua tháng", () => {
  const r = buildTelesalesReport({
    from: "2026-10-30", to: "2026-11-02", prev: { from: "2026-10-26", to: "2026-10-29" },
    appointments: [], fb: null, staff: [], sold: new Set(),
  });
  assert.deepEqual(r.days.map((d) => d.date), ["2026-10-30", "2026-10-31", "2026-11-01", "2026-11-02"]);
});

test("cơ cấu đếm theo lượt đặt trong kỳ VN, kể cả khách cũ và lịch thiếu hồ sơ", () => {
  const at = "2026-11-12T17:00:00Z";
  const before = "2026-11-12T16:59:59Z";
  const customer = { created_at: at, source: "instagrams" };
  const rows = [
    { created_at: before, customer },
    { created_at: at, customer },
    { created_at: at, customer },
    { created_at: at, customer: { created_at: before, source: "whatsapp" } },
    { created_at: at, customer: null },
    { created_at: "2026-11-13T17:00:00Z", customer },
  ];
  assert.deepEqual(bookingBreakdown(rows, "2026-11-13", "2026-11-13"), {
    sources: { instagrams: 2, whatsapp: 1, other: 1 },
    customers: { fresh: 2, returning: 1, unknown: 1 },
  });
});
