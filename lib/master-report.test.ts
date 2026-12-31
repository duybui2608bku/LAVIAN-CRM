import assert from "node:assert/strict";
import { test } from "node:test";

import { buildMasterReport, countedRatings, type MasterRating, type MasterTour, type MasterUpsale } from "./master-report.ts";
import { canViewMasterReport } from "./permissions.ts";

const an = { id: "an", user_name: "An", avatar_url: null, master: true };
const binh = { id: "binh", user_name: "Bình", avatar_url: null, master: true };
const boss = { id: "boss", user_name: "Sếp", avatar_url: null, master: false };

const tour = (t: Partial<MasterTour> & { id: string }): MasterTour => ({
  tour_date: "2026-12-05", created_at: "2026-12-01T03:00:00Z", technician_id: "an", customer_id: t.id, card_item_id: `i-${t.id}`,
  service_detail: "new", confirmed_at: null, bill_amount: 5_000_000, ...t,
});
const run = (tours: MasterTour[], upsells: MasterUpsale[] = [], ratings: MasterRating[] = []) => buildMasterReport({
  from: "2026-12-01", to: "2026-12-31", prev: { from: "2026-10-31", to: "2026-11-30" }, today: "2026-12-24", tours, upsells, ratings, staff: [an, binh, boss],
});

test("hoá đơn chỉ ở tour đầu của dòng dịch vụ, công tính từng tour theo loại", () => {
  const r = run([
    tour({ id: "1", card_item_id: "x", customer_id: "k", tour_date: "2026-11-10" }),
    tour({ id: "2", card_item_id: "x", customer_id: "k", service_detail: "retouch", technician_id: "binh" }),
    tour({ id: "3", customer_id: "k", service_detail: "laser", technician_id: "binh", confirmed_at: "2026-12-06T03:00:00Z" }),
  ]);
  const b = r.masters.find((m) => m.id === "binh")!;
  assert.deepEqual([b.tours, b.customers, b.bill, b.bills, b.commission, b.unconfirmed], [2, 1, 5_000_000, 1, 150_000, 1]);
  assert.deepEqual([b.kinds.retouch, b.kinds.laser, b.kinds.new], [1, 1, 0]);
  assert.deepEqual([r.prev.tours, r.prev.bill, r.prev.commission], [1, 5_000_000, 350_000]);
});

test("tour đầu chưa ai nhận vẫn giữ hoá đơn, tour sau không ghi lại", () => {
  const r = run([tour({ id: "1", card_item_id: "x", technician_id: null }), tour({ id: "2", card_item_id: "x", tour_date: "2026-12-20" })]);
  assert.deepEqual([r.cur.tours, r.cur.bill, r.cur.commission], [1, 0, 350_000]);
});

test("tour sắp tới chưa tính là đã làm; chưa ai nhận chỉ đếm tour quá ngày trong kỳ", () => {
  const r = run([
    tour({ id: "1", tour_date: "2026-12-24" }), tour({ id: "2", tour_date: "2026-12-30" }),
    tour({ id: "3", technician_id: null, tour_date: "2026-12-23" }), tour({ id: "4", technician_id: null, tour_date: "2026-12-24" }),
    tour({ id: "5", technician_id: null, tour_date: "2026-11-23" }),
  ]);
  assert.equal(r.cur.tours, 1);
  assert.equal(r.days.length, 31);
  assert.deepEqual(r.days.filter((d) => d.tours), [{ date: "2026-12-24", tours: 1, fresh: 1 }]);
});

test("bán thêm: chỉ dịch vụ Master tự thêm, theo ngày UTC+7", () => {
  const at = "2026-11-30T17:30:00Z"; // 01/12 giờ VN
  const r = run([tour({ id: "1" })], [
    { created_by: "an", price: 2_000_000, created_at: at }, { created_by: "boss", price: 9_000_000, created_at: at }, { created_by: null, price: 1, created_at: at },
  ]);
  assert.deepEqual([r.cur.upsale, r.cur.upsales, r.prev.upsale], [2_000_000, 1, 0]);
});

test("đánh giá: mỗi khách 1 lần cho mỗi Master, lấy lần mới nhất; link chung thì mỗi lượt 1 khách", () => {
  const rate = (id: string, master_id: string | null, master_stars: number, customer_id: string | null, day = "10"): MasterRating =>
    ({ id, master_id, master_stars, customer_id, created_at: `2026-12-${day}T03:00:00Z` });
  const ratings = [
    rate("1", "an", 5, "k", "20"), rate("2", "an", 1, "k"), rate("3", "binh", 3, "k"),
    rate("4", "an", 4, null), rate("5", "an", 2, null), rate("6", null, 1, "x"), rate("7", "boss", 5, "y"),
    { ...rate("8", "an", 1, "z"), created_at: "2026-11-30T16:59:00Z" },
  ];
  const r = run([], [], ratings);
  // Danh sách mở ra khi bấm số phải đúng những lượt đã đếm.
  assert.deepEqual(countedRatings(ratings, "2026-12-01", "2026-12-31").map((x) => x.id).sort(), ["1", "3", "4", "5", "7"]);
  const of = (id: string) => r.masters.find((m) => m.id === id)!.ratings;
  assert.deepEqual(of("an"), { good: 2, neutral: 0, bad: 1, total: 3 });
  assert.deepEqual(of("binh"), { good: 0, neutral: 1, bad: 0, total: 1 });
  assert.deepEqual(of("boss"), { good: 1, neutral: 0, bad: 0, total: 1 });
  assert.deepEqual([r.cur.ratings, r.prev.ratings.bad], [{ good: 3, neutral: 1, bad: 1, total: 5 }, 1]);
});

test("Master đang làm luôn có dòng; tổng bảng bằng thẻ số", () => {
  const r = run([tour({ id: "1" }), tour({ id: "2", technician_id: "boss" })]);
  assert.deepEqual(r.masters.map((m) => m.id).sort(), ["an", "binh", "boss"]);
  for (const k of ["tours", "bill", "commission", "upsale", "unconfirmed"] as const)
    assert.equal(r.masters.reduce((s, m) => s + m[k], 0), r.cur[k], k);
});

test("canViewMasterReport: chỉ quản trị viên và Master Leader", () => {
  assert.equal(canViewMasterReport({ role: "admin", department: null }), true);
  assert.equal(canViewMasterReport({ role: "user", department: "technician_leader" }), true);
  for (const department of ["technician", "telesales_leader", "sales_leader"]) assert.equal(canViewMasterReport({ role: "user", department }), false);
  assert.equal(canViewMasterReport(null), false);
});
