import assert from "node:assert/strict";
import { test } from "node:test";

import { careDigestCounts, careTasks, careWaiting, isTodo, nextTours, type CareCustomer, type CareSource, type CareTour } from "./care.ts";

const ME = "me";
const laserItem = { id: "i-laser", service_id: "s-laser", sessions: 3, refunded_at: null, service: { group_id: "laser", tourable: true } };
const browItem = { id: "i-brow", service_id: "s-brow", sessions: 2, refunded_at: null, service: { group_id: "alis", tourable: true } };
const card = { id: "c1", customer_id: "k1", cancelled_at: null, items: [laserItem, browItem] };
const customer = (patch: Partial<CareCustomer> = {}): CareCustomer => ({
  id: "k1", full_name: "Siti", phone: "0812", staff_id: ME, thread_link: null, next_at: null, cared_until: null, ...patch,
});
let seq = 0;
const tour = (patch: Partial<CareTour>): CareTour => ({
  id: `t${++seq}`, card_item_id: "i-brow", tour_date: "2026-12-01", service_detail: "new", service_session: null,
  technician_id: "master", planned: false, ...patch,
});
const src = (tours: CareTour[], c: Partial<CareCustomer> = {}): CareSource => ({ cards: [card], tours, customers: [customer(c)] });

test("cần hỏi thăm: tour đã làm (có Master, ngày ≤ hôm nay) → 1 việc / khách", () => {
  const [w] = careWaiting(src([tour({})]), "2026-12-02");
  assert.equal(w.task, "aftercare");
  assert.equal(w.customer_id, "k1");
  assert.equal(w.date, "2026-12-01");
  assert.equal(w.n, 1);
});

test("không hỏi thăm: tour dự kiến, tour tương lai, tour quá ngày chưa có Master", () => {
  const tours = [tour({ planned: true, technician_id: null }), tour({ tour_date: "2026-12-05" }), tour({ technician_id: null })];
  assert.deepEqual(careWaiting(src(tours), "2026-12-02"), []);
});

test("nhiều tour chưa hỏi → 1 dòng, mốc = tour gần nhất, n = số tour", () => {
  const tours = [tour({ card_item_id: "i-laser", service_detail: "laser", service_session: 1, tour_date: "2026-11-23" }),
    tour({ card_item_id: "i-laser", service_detail: "laser", service_session: 2, tour_date: "2026-12-13" })];
  const w = careWaiting(src(tours), "2026-12-14");
  assert.equal(w.length, 1);
  assert.equal(w[0].last.service_session, 2);
  assert.equal(w[0].n, 2);
});

test("đã hỏi thăm → hết; làm tour mới sau mốc → quay lại", () => {
  const first = tour({ tour_date: "2026-11-23" });
  assert.deepEqual(careWaiting(src([first], { cared_until: "2026-11-23" }), "2026-12-14"), []);
  const w = careWaiting(src([first, tour({ tour_date: "2026-12-13", service_detail: "retouch", service_session: 1 })],
    { cared_until: "2026-11-23" }), "2026-12-14");
  assert.equal(w[0].date, "2026-12-13");
  assert.equal(w[0].n, 1);
});

test("thẻ huỷ / hoàn → không hỏi thăm", () => {
  const s = src([tour({})]);
  s.cards = [{ ...card, cancelled_at: "2026-12-01T00:00:00Z" }];
  assert.deepEqual(careWaiting(s, "2026-12-02"), []);
});

test("tour tiếp theo: sau Laser thấy Làm mới dự kiến; tour thật sớm hơn được ưu tiên; tour thật quá ngày chưa Master bị bỏ", () => {
  const laser = tour({ card_item_id: "i-laser", service_detail: "laser", service_session: 1, tour_date: "2026-12-01" });
  const planned = tour({ planned: true, technician_id: null, tour_date: "2026-12-21" });
  const stale = tour({ technician_id: null, tour_date: "2026-11-28", service_detail: "laser", card_item_id: "i-laser" });
  assert.equal(nextTours(src([laser, planned, stale]), "2026-12-02").get("k1")?.id, planned.id);
  const real = tour({ technician_id: null, tour_date: "2026-12-15", card_item_id: "i-laser", service_detail: "laser", service_session: 2 });
  assert.equal(nextTours(src([laser, planned, real]), "2026-12-02").get("k1")?.id, real.id);
  assert.equal(nextTours(src([laser]), "2026-12-02").get("k1"), undefined);
});

test("careTasks gộp hỏi thăm + đến hạn liệu trình, cũ nhất trước", () => {
  // Laser 1 ngày 01/11 → kiểm tra 21/11 (đến hạn) + hỏi thăm sau tour 01/11.
  const tasks = careTasks(src([tour({ card_item_id: "i-laser", service_detail: "laser", service_session: 1, tour_date: "2026-11-01" })]),
    "2026-12-02");
  assert.deepEqual(tasks.map((t) => [t.task, t.date]), [["aftercare", "2026-11-01"], ["laser_check", "2026-11-21"]]);
});

test("Cần làm: hỏi thăm luôn cần; liệu trình có lịch hẹn → Đã hẹn", () => {
  const [after, check] = careTasks(src([tour({ card_item_id: "i-laser", service_detail: "laser", service_session: 1, tour_date: "2026-11-01" })]),
    "2026-12-02");
  const booked = { next_at: "2026-12-05T10:00:00+07:00" };
  assert.equal(isTodo(after, booked, "2026-12-02"), true);
  assert.equal(isTodo(check, booked, "2026-12-02"), false);
  assert.equal(isTodo(check, { next_at: null }, "2026-12-02"), true);
  assert.equal(isTodo({ ...check, date: "2026-12-05" }, { next_at: null }, "2026-12-02"), false);
});

test("thông báo sáng: chỉ khách của mình; đếm quá hạn liệu trình + khách cần hỏi thăm", () => {
  const s = src([tour({ card_item_id: "i-laser", service_detail: "laser", service_session: 1, tour_date: "2026-11-01" })]);
  assert.deepEqual(careDigestCounts(s, ME, "2026-12-02"), { today: 0, overdue: 1, care: 1 });
  assert.deepEqual(careDigestCounts(s, ME, "2026-11-21"), { today: 1, overdue: 0, care: 1 });
  assert.deepEqual(careDigestCounts(s, "other", "2026-12-02"), { today: 0, overdue: 0, care: 0 });
});
