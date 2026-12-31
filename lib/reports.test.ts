import assert from "node:assert/strict";
import { test } from "node:test";

import { convertMoney, formatAdMoney, formatFromIdr, parseRate, toCurrency } from "./currency.ts";
import { arrivedIn } from "./kpi.ts";
import { buildDays, change, dayCount, previousRange, rangeError, rankOf, ratio, salesCommission, totals, trendRange, vnDay } from "./reports.ts";

test("rangeError: sai định dạng / ngược / quá dài", () => {
  assert.equal(rangeError("2026-11-01", "2026-11-07"), null);
  assert.equal(rangeError("2026-11-01", "2026-11-01", 1), null);
  assert.deepEqual(rangeError("2026-11-1", "2026-11-07"), ["badRange"]);
  assert.deepEqual(rangeError("2026-11-07", "2026-11-01"), ["badRange"]);
  assert.equal(rangeError("2026-11-01", "2026-12-01", 31), null);
  assert.deepEqual(rangeError("2026-11-01", "2026-12-02", 31), ["maxDays", { n: 31 }]);
});

test("trendRange: trang lọc 1 ngày thì biểu đồ lấy 7 ngày, còn lại giữ nguyên", () => {
  assert.deepEqual(trendRange("2026-12-26", "2026-12-26"), { from: "2026-12-20", to: "2026-12-26" });
  assert.deepEqual(trendRange("2026-12-25", "2026-12-26"), { from: "2026-12-25", to: "2026-12-26" });
});

test("previousRange lấy kỳ liền trước cùng số ngày", () => {
  assert.equal(dayCount("2026-11-01", "2026-11-07"), 7);
  assert.deepEqual(previousRange("2026-11-01", "2026-11-07"), {
    from: "2026-10-25",
    to: "2026-10-31",
  });
  assert.deepEqual(previousRange("2026-03-01", "2026-03-01"), {
    from: "2026-02-28",
    to: "2026-02-28",
  });
});

test("vnDay đổi UTC sang ngày UTC+7", () => {
  assert.equal(vnDay("2026-11-08T16:59:59Z"), "2026-11-08");
  assert.equal(vnDay("2026-11-08T17:00:00Z"), "2026-11-09");
});

test("buildDays: Data theo ngày tạo khách, Booking + có cọc theo ngày tạo lịch, đến / huỷ / không đến theo ngày hẹn, doanh thu theo thẻ, thực thu theo tiền thu", () => {
  const rows = buildDays("2026-11-01", "2026-11-02", {
    fb: new Map([["2026-11-01", { spend: 100, messages: 4 }]]),
    customers: [
      { created_at: "2026-11-01T02:00:00Z" },
      { created_at: "2026-11-01T03:00:00Z" },
      { created_at: "2026-11-01T18:00:00Z" }, // = 02/11 giờ VN
      { created_at: "2026-10-30T03:00:00Z" }, // ngoài khoảng
    ],
    appointments: [
      { created_at: "2026-11-01T05:00:00Z", customer: { created_at: "2026-11-01T02:00:00Z", deposit_amount: 500_000 } }, // khách mới
      { created_at: "2026-11-01T17:30:00Z", customer: { created_at: "2026-10-20T02:00:00Z", deposit_amount: 0 } }, // = 02/11 giờ VN, khách cũ
      { created_at: "2026-11-02T05:00:00Z", customer: null },
      { created_at: "2026-10-29T05:00:00Z", customer: { created_at: "2026-10-29T05:00:00Z", deposit_amount: 100 } }, // ngoài khoảng
    ],
    visits: [
      { created_at: "2026-10-30T03:00:00Z", scheduled_at: "2026-11-02T03:00:00Z", visit_status: "done", sold: true }, // đã mua
      { created_at: "2026-11-01T03:00:00Z", scheduled_at: "2026-11-02T04:00:00Z", visit_status: "no_purchase", sold: false },
      { created_at: "2026-10-30T03:00:00Z", scheduled_at: "2026-11-03T03:00:00Z", visit_status: "arrived", sold: true }, // ngoài khoảng
      { created_at: "2026-10-30T03:00:00Z", scheduled_at: "2026-11-01T03:00:00Z", visit_status: "cancelled", sold: false },
      { created_at: "2026-10-30T03:00:00Z", scheduled_at: "2026-11-01T04:00:00Z", visit_status: "rescheduled", sold: false },
      { created_at: "2026-10-30T03:00:00Z", scheduled_at: "2026-11-02T05:00:00Z", visit_status: "waiting", sold: false }, // đã qua giờ hẹn
      { created_at: "2026-10-30T03:00:00Z", scheduled_at: "2026-11-02T09:00:00Z", visit_status: "waiting", sold: false }, // chưa tới giờ hẹn
    ],
    cards: [{ created_at: "2026-11-01T18:00:00Z", value: 800, due: 300 }, { created_at: "2026-11-01T18:00:00Z", value: 0, due: -50 }], // = 02/11 giờ VN
    money: [
      { at: "2026-11-02T03:00:00Z", amount: 300 }, // cọc trừ vào thẻ
      { at: "2026-11-01T17:30:00Z", amount: 400 }, // = 02/11 giờ VN
      { at: "2026-11-02T05:00:00Z", amount: -200 }, // hoàn tiền khách
      { at: "2026-10-31T03:00:00Z", amount: 999 }, // ngoài khoảng
    ],
  }, Date.parse("2026-11-02T06:00:00Z"));
  assert.deepEqual(rows, [
    { date: "2026-11-01", spend: 100, messages: 4, data: 2, bookings: 1, newBookings: 1, deposits: 1, due: 2, newDue: 0, scheduled: 1, arrivals: 0, cancelled: 1, rescheduled: 1, noShows: 0, purchases: 0, cards: 0, revenue: 0, collected: 0, debt: 0 },
    { date: "2026-11-02", spend: 0, messages: 0, data: 1, bookings: 2, newBookings: 0, deposits: 0, due: 4, newDue: 1, scheduled: 0, arrivals: 2, cancelled: 0, rescheduled: 0, noShows: 1, purchases: 1, cards: 2, revenue: 800, collected: 500, debt: 300 },
  ]);
  const t = totals(rows);
  assert.deepEqual([t.costPerMessage, t.costPerBooking, t.costPerVisit, t.costPerArrival], [25, 100 / 3, 100 / 6, 50]);
  assert.equal(t.revenue, 800);
  assert.equal(t.collected, 500);
  assert.equal(t.avgOrder, 400); // Doanh thu / số thẻ
  assert.equal(totals(rows.slice(0, 1)).avgOrder, null); // ngày không có đơn
  assert.equal(ratio(t.purchases, t.arrivals), 0.5); // tỉ lệ chốt
  assert.equal(totals(rows, "IDR").adsPct, 0.125); // Chi tiêu / Doanh thu
  assert.equal(totals(rows, "VND", 1.6).adsPct, 0.078125); // 100 VND = 62,5 IDR
  assert.equal(t.adsPct, null); // không rõ loại tiền
  assert.equal(totals(rows.slice(0, 1), "IDR").adsPct, null); // ngày chưa có doanh thu
});

test("khách mới tính theo từng kỳ: khách của kỳ trước đặt ở kỳ này là khách cũ", () => {
  const at = (d: string) => `${d}T03:00:00Z`;
  const booking = (created: string, customer: string) => ({ created_at: at(created), customer: { created_at: at(customer), deposit_amount: null } });
  const rows = buildDays("2026-11-01", "2026-11-04", {
    fb: null, customers: null, visits: null, cards: null, money: null,
    appointments: [booking("2026-11-01", "2026-11-01"), booking("2026-11-02", "2026-10-01"), booking("2026-11-03", "2026-11-02"), booking("2026-11-04", "2026-11-03")],
  }, undefined, "2026-11-03");
  assert.deepEqual(rows.map((r) => r.newBookings), [1, 0, 0, 1]);
});

test("Lịch hẹn mới: Booking tạo cùng kỳ với ngày hẹn; Booking của kỳ trước hẹn ở kỳ này không tính", () => {
  const visit = (created: string, day: string) => ({ created_at: `${created}T03:00:00Z`, scheduled_at: `${day}T05:00:00Z`, visit_status: "waiting", sold: false });
  const rows = buildDays("2026-11-01", "2026-11-04", {
    fb: null, customers: null, appointments: null, cards: null, money: null,
    visits: [visit("2026-11-01", "2026-11-02"), visit("2026-10-31", "2026-11-02"), visit("2026-11-02", "2026-11-03"), visit("2026-11-03", "2026-11-04")],
  }, undefined, "2026-11-03");
  assert.deepEqual(rows.map((r) => [r.due, r.newDue, r.scheduled]), [[0, 0, 1], [2, 1, 0], [1, 0, 1], [1, 1, 0]]); // scheduled: theo ngày tạo Booking
});

test("nguồn lỗi → null, chia cho 0 → null", () => {
  const rows = buildDays("2026-11-01", "2026-11-01", {
    fb: null,
    customers: [],
    appointments: null,
    visits: [],
    cards: [],
    money: [],
  });
  const t = totals(rows);
  assert.equal(t.spend, null);
  assert.equal(t.data, 0);
  assert.equal(t.bookings, null);
  assert.equal(ratio(t.purchases, t.arrivals), null); // chưa có khách đến → "—", không phải 0%
  assert.equal(change(5, 0), null);
  assert.equal(change(15, 10), 0.5);
});

test("arrivedIn: ngày hẹn trong kỳ (giờ VN) và đã đến", () => {
  const a = { scheduled_at: "2026-11-30T18:00:00Z", visit_status: "done" }; // = 01/12 giờ VN
  assert.equal(arrivedIn(a, "2026-11-01", "2026-11-30"), false);
  assert.equal(arrivedIn(a, "2026-12-01", "2026-12-31"), true);
  assert.equal(arrivedIn({ ...a, visit_status: "waiting" }, "2026-12-01", "2026-12-31"), false);
});

test("convertMoney: IDR ↔ VND, tiền lạ → null", () => {
  assert.equal(convertMoney(1_600_000, "VND", "IDR", 1.6), 1_000_000);
  assert.equal(convertMoney(1_000_000, "IDR", "VND", 1.6), 1_600_000);
  assert.equal(convertMoney(500, "IDR", "IDR", 1.6), 500);
  assert.equal(convertMoney(500, "USD", "VND", 1.6), null);
  assert.equal(convertMoney(null, "VND", "IDR", 1.6), null);
});

test("tiền theo loại tiền đang chọn, ROAS không đổi theo loại tiền", () => {
  const vnd = { currency: "VND", rate: 1.6 } as const;
  const idr = { currency: "IDR", rate: 1.6 } as const;
  assert.deepEqual([undefined, "VND", "IDR", "USD"].map(toCurrency), ["IDR", "VND", "IDR", "IDR"]); // mặc định Rupiah
  assert.equal(formatFromIdr(407_925_000, vnd).replace(/\s/g, " "), "652.680.000 ₫");
  assert.equal(formatFromIdr(null, vnd), "");
  assert.deepEqual([formatAdMoney(1_600_000, "VND", "vi", vnd), formatAdMoney(1_600_000, "VND", "vi", idr), formatAdMoney(5, "USD", "en", vnd)].map((s) => s.replace(/\s/g, " ")),
    ["1.600.000 ₫", "Rp 1.000.000", "$5"]);
  for (const to of ["VND", "IDR"] as const) {
    const roas = convertMoney(407_925_000, "IDR", to, 1.6)! / convertMoney(73_718_790, "VND", to, 1.6)!;
    assert.equal(roas.toFixed(2), "8.85");
  }
});

test("parseRate: 3 số lẻ, số lạ thì ném", () => {
  assert.equal(parseRate(1.40883107), 1.409);
  for (const bad of [undefined, null, "1.41", 0, NaN, 0.00071, 14107]) assert.throws(() => parseRate(bad));
});

test("hoa hồng Sales = 0,5% tiền thực thu trong kỳ, hoàn tiền trừ ngược, theo người bán", () => {
  const rows = salesCommission([
    { at: "2026-11-01T03:00:00Z", amount: 2_000_000, seller: "An" }, // cọc trừ vào thẻ
    { at: "2026-11-05T03:00:00Z", amount: 8_000_000, seller: "An" },
    { at: "2026-11-06T03:00:00Z", amount: -1_000_000, seller: "An" }, // hoàn khách
    { at: "2026-11-03T03:00:00Z", amount: 3_000_000, seller: "Bình" },
    { at: "2026-10-31T16:59:00Z", amount: 5_000_000, seller: "Bình" }, // 23:59 VN 31/10 → ngoài kỳ
  ], "2026-11-01", "2026-11-30");
  assert.deepEqual(rows, [
    { seller: "An", collected: 9_000_000, commission: 45_000 },
    { seller: "Bình", collected: 3_000_000, commission: 15_000 },
  ]);
});

test("rankOf: bằng nhau cùng hạng, hạng sau nhảy số", () => {
  const values = [5, 9, 5, 1];
  assert.deepEqual(values.map((v) => rankOf(values, v)), [2, 1, 2, 4]);
});
