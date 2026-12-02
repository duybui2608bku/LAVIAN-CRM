import { journeyDue, tourOrder } from "./cards.ts";

// ───────── Chăm sóc khách hàng — thẻ liệu trình (openspec customer-care-cards, sếp chốt 2026-12-02) ─────────
// Danh sách tự tính từ thẻ + tour + lượt hỏi thăm (RPC journey_due_source), dùng chung trang /care/cards và thông báo sáng.
// - Cần hỏi thăm: khách có tour ĐÃ LÀM sau mốc lượt hỏi thăm gần nhất — không mốc ngày cố định.
// - Đến hạn liệu trình: journeyDue (kiểm tra Laser / Plasma, Dặm).
// Literal import (./cards.ts) để node --test chạy được.

type Item = Parameters<typeof journeyDue>[0][number]["items"][number];
export type CareCard = {
  id: string; customer_id: string; cancelled_at: string | null; refunded_at?: string | null;
  items: (Item & { is_upsale?: boolean })[]; // is_upsale: DV bán thêm vào thẻ có sẵn (nhãn Upsale)
};
export type CareTour = {
  id: string; card_item_id: string | null; tour_date: string; service_detail: string | null; service_session: number | null;
  technician_id: string | null; planned?: boolean;
};
export type CareCustomer = {
  id: string; full_name: string; phone: string; staff_id: string | null; thread_link: string | null;
  next_at: string | null; // lịch hẹn sắp tới gần nhất
  cared_until: string | null; // mốc lượt hỏi thăm gần nhất (YYYY-MM-DD)
};
/** Lượt hỏi thăm 7 ngày gần nhất (bộ lọc "Đã hỏi thăm" + hoàn tác). */
export type CareCheckin = {
  id: string; customer_id: string; covered_until: string; created_by: string; created_at: string; note: string | null;
  customer: Omit<CareCustomer, "next_at" | "cared_until">;
};
export type CareSource = { cards: CareCard[]; tours: CareTour[]; customers: CareCustomer[]; checkins?: CareCheckin[] };

/** aftercare = Hỏi thăm sau tour; laser_check / retouch = Đến hạn liệu trình (journeyDue). */
export type CareTaskKind = "aftercare" | "laser_check" | "retouch";
export type CareTask = {
  key: string;
  customer_id: string;
  task: CareTaskKind;
  /** Hỏi thăm: số tour chưa hỏi thăm; Dặm: lần dặm; Kiểm tra: lần laser. */
  n: number;
  /** Hỏi thăm: ngày tour đã làm gần nhất; liệu trình: ngày đến hạn. YYYY-MM-DD */
  date: string;
  item_id: string; // dòng DV của thẻ (tra tên DV)
  last: CareTour; // tour làm mốc
};

/** Tour đã làm: tour thật, có Master nhận, ngày ≤ hôm nay. Quá ngày mà chưa có Master = chưa chắc đã làm. */
export const isDoneTour = (t: CareTour, today: string) => !t.planned && !!t.technician_id && t.tour_date <= today;

/** Tour của thẻ hiệu lực, theo khách. */
function toursByCustomer(src: Pick<CareSource, "cards" | "tours">) {
  const owner = new Map<string, string>();
  for (const c of src.cards) if (!c.cancelled_at && !c.refunded_at) for (const i of c.items) owner.set(i.id, c.customer_id);
  const out = new Map<string, CareTour[]>();
  for (const t of src.tours) {
    const customer = t.card_item_id ? owner.get(t.card_item_id) : undefined;
    if (customer) out.set(customer, [...(out.get(customer) ?? []), t]);
  }
  return out;
}

/**
 * Khách cần hỏi thăm: tour đã làm có ngày > mốc lượt hỏi thăm gần nhất (chưa hỏi lần nào = mọi tour đã làm).
 * 1 khách = 1 việc: mốc = tour đã làm gần nhất, `n` = số tour chưa hỏi thăm.
 */
export function careWaiting(src: Pick<CareSource, "cards" | "tours" | "customers">, today: string): CareTask[] {
  const cared = new Map(src.customers.map((c) => [c.id, c.cared_until]));
  const out: CareTask[] = [];
  for (const [customer, tours] of toursByCustomer(src)) {
    const since = cared.get(customer) ?? "";
    const open = tours.filter((t) => isDoneTour(t, today) && t.tour_date > since).sort(tourOrder);
    const last = open.at(-1);
    if (last) out.push({ key: `${customer}:aftercare`, customer_id: customer, task: "aftercare", n: open.length,
      date: last.tour_date, item_id: last.card_item_id!, last });
  }
  return out;
}

/**
 * Tour tiếp theo của mỗi khách: tour chưa làm — dự kiến (kể cả đã qua ngày, lộ trình chưa chốt) hoặc tour thật ngày ≥ hôm nay;
 * lấy ngày sớm nhất (cùng ngày: xoá cũ trước). Tour thật quá ngày chưa có Master bị bỏ (không biết đã làm chưa).
 */
export function nextTours(src: Pick<CareSource, "cards" | "tours">, today: string) {
  const out = new Map<string, CareTour>();
  for (const [customer, tours] of toursByCustomer(src)) {
    const next = tours.filter((t) => !isDoneTour(t, today) && (t.planned || t.tour_date >= today)).sort(tourOrder)[0];
    if (next) out.set(customer, next);
  }
  return out;
}

/** Mọi việc CSKH thẻ: Cần hỏi thăm + Đến hạn liệu trình, cũ nhất trước (khách chờ lâu nhất lên đầu). */
export function careTasks(src: CareSource, today: string): CareTask[] {
  const journey: CareTask[] = journeyDue(src.cards, src.tours).map((d) => ({
    key: `${d.item.id}:${d.task}`, customer_id: d.card.customer_id, task: d.task, n: d.n, date: d.due, item_id: d.item.id, last: d.last,
  }));
  return [...careWaiting(src, today), ...journey].sort((a, b) => a.date.localeCompare(b.date));
}

/** "Cần làm": mọi việc hỏi thăm; việc liệu trình đến hạn (≤ hôm nay) mà khách chưa có lịch hẹn. */
export const isTodo = (t: CareTask, customer: Pick<CareCustomer, "next_at"> | undefined, today: string) =>
  t.task === "aftercare" || (!customer?.next_at && t.date <= today);

/**
 * Thông báo sáng của 1 người (khớp lọc "Cần làm" + Telesales = mình ở /care/cards):
 * `today` / `overdue` = việc liệu trình hạn hôm nay / quá hạn chưa hẹn; `care` = số khách cần hỏi thăm.
 */
export function careDigestCounts(src: CareSource, me: string, today: string) {
  const customers = new Map(src.customers.map((c) => [c.id, c]));
  const counts = { today: 0, overdue: 0, care: 0 };
  for (const t of careTasks(src, today)) {
    const c = customers.get(t.customer_id);
    if (c?.staff_id !== me || !isTodo(t, c, today)) continue;
    if (t.task === "aftercare") counts.care++;
    else if (t.date === today) counts.today++;
    else counts.overdue++;
  }
  return counts;
}
