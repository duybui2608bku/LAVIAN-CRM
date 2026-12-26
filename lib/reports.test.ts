import assert from "node:assert/strict";
import { test } from "node:test";

import { convertMoney, formatFromIdr, reportCurrency } from "./currency.ts";
import { arrivedIn } from "./kpi.ts";
import { buildDays, change, dayCount, previousRange, rangeError, ratio, salesCommission, totals, trendRange, vnDay } from "./reports.ts";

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

test("buildDays: Data + Đặt cọc (tiền cọc > 0) theo ngày tạo khách, Đặt lịch theo ngày tạo lịch, doanh thu theo tiền thu ở thẻ", () => {
  const rows = buildDays("2026-11-01", "2026-11-02", {
    fb: new Map([["2026-11-01", { spend: 100, messages: 4 }]]),
    customers: [
      { id: "a", created_at: "2026-11-01T02:00:00Z", deposit_amount: null },
      { id: "b", created_at: "2026-11-01T03:00:00Z", deposit_amount: 500_000 },
      { id: "c", created_at: "2026-11-01T18:00:00Z", deposit_amount: 200_000 }, // = 02/11 giờ VN
      { id: "d", created_at: "2026-10-30T03:00:00Z", deposit_amount: 100 }, // ngoài khoảng
    ],
    appointments: [
      { created_at: "2026-11-01T05:00:00Z" },
      { created_at: "2026-11-01T17:30:00Z" }, // = 02/11 giờ VN
      { created_at: "2026-10-29T05:00:00Z" }, // ngoài khoảng
    ],
    arrivals: [
      { scheduled_at: "2026-11-02T03:00:00Z", created_at: "2026-11-01T17:30:00Z" }, // tạo 00:30 ngày 02 giờ VN → đến trong ngày
      { scheduled_at: "2026-11-02T04:00:00Z", created_at: "2026-11-01T16:30:00Z" }, // tạo 23:30 ngày 01 giờ VN
      { scheduled_at: "2026-11-03T03:00:00Z", created_at: "2026-11-03T02:00:00Z" }, // ngoài khoảng
    ],
    purchases: [{ created_at: "2026-11-01T18:00:00Z" }], // = 02/11 giờ VN
    money: [
      { at: "2026-11-02T03:00:00Z", amount: 300 }, // cọc trừ vào thẻ
      { at: "2026-11-01T17:30:00Z", amount: 400 }, // = 02/11 giờ VN
      { at: "2026-11-02T05:00:00Z", amount: -200 }, // hoàn tiền khách
      { at: "2026-10-31T03:00:00Z", amount: 999 }, // ngoài khoảng
    ],
  });
  assert.deepEqual(rows, [
    { date: "2026-11-01", spend: 100, messages: 4, data: 2, deposits: 1, bookings: 1, arrivals: 0, arrivedSameDay: 0, purchases: 0, revenue: 0 },
    { date: "2026-11-02", spend: 0, messages: 0, data: 1, deposits: 1, bookings: 1, arrivals: 2, arrivedSameDay: 1, purchases: 1, revenue: 500 },
  ]);
  const t = totals(rows);
  assert.equal(t.costPerMessage, 25);
  assert.equal(t.revenue, 500);
  assert.equal(t.avgOrder, 500); // Doanh thu / Mua
  assert.equal(totals(rows.slice(0, 1)).avgOrder, null); // ngày không có đơn
  assert.equal(ratio(t.purchases, t.arrivals), 0.5); // tỉ lệ chốt
  assert.equal(totals(rows, "IDR").adsPct, 0.2); // Chi tiêu / Doanh thu
  assert.equal(totals(rows, "VND").adsPct, 0.125); // 100 VND = 62,5 IDR
  assert.equal(t.adsPct, null); // không rõ loại tiền
  assert.equal(totals(rows.slice(0, 1), "IDR").adsPct, null); // ngày chưa có doanh thu
});

test("nguồn lỗi → null, chia cho 0 → null", () => {
  const rows = buildDays("2026-11-01", "2026-11-01", {
    fb: null,
    customers: [],
    appointments: null,
    arrivals: [],
    purchases: [],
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
  assert.equal(convertMoney(1_600_000, "VND", "IDR"), 1_000_000);
  assert.equal(convertMoney(1_000_000, "IDR", "VND"), 1_600_000);
  assert.equal(convertMoney(500, "IDR", "IDR"), 500);
  assert.equal(convertMoney(500, "USD", "VND"), null);
  assert.equal(convertMoney(null, "VND", "IDR"), null);
});

test("tiền trang Báo cáo theo ngôn ngữ, ROAS không đổi theo loại tiền", () => {
  assert.deepEqual(["vi", "id", "en"].map(reportCurrency), ["VND", "IDR", "IDR"]);
  assert.equal(formatFromIdr(407_925_000, "VND").replace(/\s/g, " "), "652.680.000 ₫");
  for (const to of ["VND", "IDR"] as const) {
    const roas = convertMoney(407_925_000, "IDR", to)! / convertMoney(73_718_790, "VND", to)!;
    assert.equal(roas.toFixed(2), "8.85");
  }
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
