/**
 * Báo cáo /reports — hàm thuần (dùng được cả server lẫn client, có test).
 * Ngày là chuỗi `YYYY-MM-DD` theo giờ VN/WIB (UTC+7), số học Date.UTC — không dính timezone máy.
 * Định nghĩa Đặt cọc / Đặt lịch: lib/kpi.ts (dùng chung với Báo cáo Telesales + pipeline /customers).
 */
import { convertMoney, FALLBACK_RATE, IDR_CURRENCY } from "./currency.ts";
import { paidOf } from "./cards.ts";
import { addDays } from "./date-presets.ts";
import { hasDeposit, isArrived, vnDay } from "./kpi.ts";

export { vnDay };

/** Mọi chỉ số. Ô số và bộ phận: components/reports/report-overview.tsx. */
export const METRICS = [
  "spend",
  "messages",
  "costPerMessage",
  "costPerBooking",
  "costPerVisit",
  "costPerArrival",
  "data",
  "adsPct",
  "bookings",
  "newBookings",
  "deposits",
  "due",
  "newDue",
  "scheduled",
  "arrivals",
  "cancelled",
  "rescheduled",
  "noShows",
  "purchases",
  "avgOrder",
  "revenue",
  "paid",
  "collected",
  "debt",
] as const;
export type Metric = (typeof METRICS)[number];

/** Phễu theo đường đi của khách. Đặt cọc không bắt buộc nên đứng riêng. */
export const FUNNEL = ["messages", "data", "bookings", "arrivals", "purchases"] as const satisfies readonly Metric[];

/** Nguồn dữ liệu: tất cả / chỉ CRM / chỉ nhập từ Google Sheet cũ (`sheet_ref`). */
export const REPORT_SOURCES = ["all", "crm", "sheet"] as const;
export type ReportSource = (typeof REPORT_SOURCES)[number];

/** Lọc theo nguồn: CRM = `sheet_ref` null, Sheet = có `sheet_ref` (builder supabase-js không có kiểu chung → ép kiểu tại chỗ). */
export function bySource<Q>(q: Q, source: ReportSource, col = "sheet_ref"): Q {
  if (source === "all") return q;
  const f = q as unknown as { is(c: string, v: null): Q; not(c: string, op: string, v: null): Q };
  return source === "crm" ? f.is(col, null) : f.not(col, "is", null);
}

/** Chỉ số tiền theo currency FB; doanh số, doanh thu, thực thu, trung bình đơn là Rupiah (`IDR_MONEY`). */
export const AD_MONEY: ReadonlySet<Metric> = new Set(["spend", "costPerMessage", "costPerBooking", "costPerVisit", "costPerArrival"]);
export const IDR_MONEY: ReadonlySet<Metric> = new Set(["avgOrder", "revenue", "paid", "collected", "debt"]);
/** Chi phí, lịch hỏng: giảm = tốt. */
export const LOWER_IS_BETTER: ReadonlySet<Metric> = new Set(["costPerMessage", "costPerBooking", "costPerVisit", "costPerArrival", "adsPct", "cancelled", "rescheduled", "noShows", "debt"]);

/** Dòng 1 ngày. `null` = nguồn lỗi. */
export type DayRow = {
  date: string;
  spend: number | null;
  messages: number | null;
  data: number | null;
  bookings: number | null;
  /** Trong số Booking: lịch của khách có tiền cọc. */
  deposits: number | null;
  /** Trong số Booking: khách cũng được tạo trong kỳ; còn lại là Booking cũ. */
  newBookings: number | null;
  /** Lịch hẹn: mọi lịch có ngày hẹn là ngày này, trạng thái nào cũng tính: mẫu số của Đã đến, Huỷ, Đổi lịch, Không đến. */
  due: number | null;
  /** Lịch hẹn mới: trong số Lịch hẹn, lịch của Booking cũng được tạo trong kỳ. */
  newDue: number | null;
  /** Cùng các lịch với `newDue` nhưng xếp vào ngày TẠO Booking: con của Booking từng ngày, không bao giờ vượt Booking (biểu đồ, bảng ngày). */
  scheduled: number | null;
  arrivals: number | null;
  cancelled: number | null;
  rescheduled: number | null;
  noShows: number | null;
  /** Trong số Đã đến: lịch đã bán thẻ, nên không bao giờ vượt Đã đến. */
  purchases: number | null;
  /** Thẻ bán trong ngày, chỉ để tính trung bình đơn. */
  cards: number | null;
  /** Doanh số: giá trị thẻ bán trong ngày. */
  revenue: number | null;
  /** Doanh thu: tiền đã thu tới nay của thẻ bán trong ngày = Doanh số − Công nợ. */
  paid: number | null;
  /** Thực thu: mọi tiền nhận trong ngày (cọc, thu ở thẻ, trả nợ thẻ cũ) − tiền hoàn. */
  collected: number | null;
  /** Công nợ: phần khách còn nợ tới nay của thẻ bán trong ngày. */
  debt: number | null;
};
type Base = Omit<DayRow, "date">;
export type Totals = Record<Metric, number | null>;

/** Số ngày của khoảng [from, to] (tính cả 2 đầu). */
export function dayCount(from: string, to: string): number {
  const ms = (s: string) => Date.parse(`${s}T00:00:00Z`);
  return Math.round((ms(to) - ms(from)) / 86_400_000) + 1;
}

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Lỗi khoảng ngày `YYYY-MM-DD` (sai định dạng / ngược / dài quá `maxDays`) dạng [khoá `serverErrors`, tham số]
 * — server action dịch bằng `te(...err)`; hợp lệ → null.
 */
export function rangeError(from: string, to: string, maxDays = Infinity): [key: string, values?: { n: number }] | null {
  if (!YMD_RE.test(from) || !YMD_RE.test(to) || from > to) return ["badRange"];
  if (dayCount(from, to) > maxDays) return ["maxDays", { n: maxDays }];
  return null;
}

/** Hạng của `value` trong bảng: 1 + số người có nhiều hơn (bằng nhau thì cùng hạng). */
export const rankOf = (values: readonly number[], value: number) => 1 + values.filter((v) => v > value).length;

/** Kỳ liền trước cùng số ngày. */
export function previousRange(from: string, to: string) {
  const n = dayCount(from, to);
  return { from: addDays(from, -n), to: addDays(from, -1) };
}

/** Kỳ của biểu đồ Theo ngày khi chưa bấm tab: theo kỳ của trang; trang lọc 1 ngày → 7 ngày kết thúc ở ngày đó. */
export const trendRange = (from: string, to: string) => ({ from: from === to ? addDays(to, -6) : from, to });

export type ReportSources = {
  /** null = FB lỗi. Ngày không có trong map = 0. */
  fb: Map<string, { spend: number; messages: number }> | null;
  /** Khách tạo trong khoảng (Data). null = DB lỗi. */
  customers: { created_at: string }[] | null;
  /** Lịch hẹn (ngày tạo) — Đặt lịch = số lịch TẠO trong ngày; Booking có cọc = trong số đó khách có tiền cọc > 0. null = DB lỗi. */
  appointments: { created_at: string; customer: { created_at: string; deposit_amount: number | null } | null }[] | null;
  /** Mọi lịch theo ngày hẹn — Lịch hẹn, Đã đến, Mua (`sold` = lịch đã bán thẻ), Huỷ, Đổi lịch, Không đến. null = DB lỗi. */
  visits: { created_at: string; scheduled_at: string; visit_status: string; sold: boolean }[] | null;
  /** Thẻ chưa huỷ (theo ngày tạo) — số thẻ, Doanh số (`value` = `cardMoney().value`), Công nợ (`due`, âm = phải hoàn khách nên không tính). null = DB lỗi. */
  cards: { created_at: string; value: number; due: number }[] | null;
  /** Thực thu (`receivedCash`, lib/cash.ts): cọc theo giờ nhận + từng lần thu ở thẻ chưa huỷ (âm = hoàn) theo giờ thu. */
  money: { at: string; amount: number }[] | null;
};

/**
 * Dựng dòng theo ngày cho khoảng [from, to] (tăng dần). `current` = ngày đầu kỳ đang xem; các ngày trước đó là kỳ trước,
 * khách mới của kỳ nào là khách tạo trong kỳ đó. Không đến = lịch đã qua giờ hẹn (trước `now`) mà vẫn Chưa đến.
 */
export function buildDays(from: string, to: string, src: ReportSources, now = Date.now(), current = from): DayRow[] {
  const rows = new Map<string, DayRow>();
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const fb = src.fb?.get(d);
    rows.set(d, {
      date: d,
      spend: src.fb ? (fb?.spend ?? 0) : null,
      messages: src.fb ? (fb?.messages ?? 0) : null,
      data: src.customers ? 0 : null,
      bookings: src.appointments ? 0 : null,
      newBookings: src.appointments ? 0 : null,
      deposits: src.appointments ? 0 : null,
      due: src.visits ? 0 : null,
      newDue: src.visits ? 0 : null,
      scheduled: src.visits ? 0 : null,
      arrivals: src.visits ? 0 : null,
      cancelled: src.visits ? 0 : null,
      rescheduled: src.visits ? 0 : null,
      noShows: src.visits ? 0 : null,
      purchases: src.visits ? 0 : null,
      cards: src.cards ? 0 : null,
      revenue: src.cards ? 0 : null,
      paid: src.cards ? 0 : null,
      collected: src.money ? 0 : null,
      debt: src.cards ? 0 : null,
    });
  }
  const add = (key: keyof Base, at: string, n = 1) => {
    const row = rows.get(vnDay(at));
    if (row) row[key]! += n;
  };
  /** Mới: khách hoặc Booking tạo cùng kỳ (đang xem / kỳ trước) với việc xảy ra lúc `at`. */
  const isNew = (row: { created_at: string } | null, at: string) => {
    if (!row) return false;
    const [day, created] = [vnDay(at), vnDay(row.created_at)];
    return day >= current ? created >= current && created <= to : created >= from && created < current;
  };
  for (const c of src.customers ?? []) add("data", c.created_at);
  for (const a of src.appointments ?? []) {
    add("bookings", a.created_at);
    if (isNew(a.customer, a.created_at)) add("newBookings", a.created_at);
    if (hasDeposit(a.customer?.deposit_amount)) add("deposits", a.created_at);
  }
  for (const v of src.visits ?? []) {
    add("due", v.scheduled_at);
    if (isNew(v, v.scheduled_at)) {
      add("newDue", v.scheduled_at);
      add("scheduled", v.created_at);
    }
    if (isArrived(v.visit_status)) {
      add("arrivals", v.scheduled_at);
      if (v.sold) add("purchases", v.scheduled_at);
    } else if (v.visit_status === "cancelled" || v.visit_status === "rescheduled") add(v.visit_status, v.scheduled_at);
    else if (v.visit_status === "waiting" && Date.parse(v.scheduled_at) < now) add("noShows", v.scheduled_at);
  }
  for (const c of src.cards ?? []) {
    add("cards", c.created_at);
    add("revenue", c.created_at, c.value);
    add("paid", c.created_at, paidOf(c));
    add("debt", c.created_at, Math.max(c.due, 0));
  }
  for (const m of src.money ?? []) add("collected", m.at, m.amount);
  return [...rows.values()];
}

/** Hoa hồng Sales = 0,5% tiền thu ở thẻ (`cardCash`, không phải Thực thu: cọc tính vào ngày bán thẻ; chủ dự án chốt 25/12/2026); thẻ tính cho ai: `cardSeller` (lib/sales-report.ts). */
export const SALES_RATE = 0.005;

/** Cộng tiền theo Sales trong kỳ [from, to] (ngày VN); hoàn tiền (âm) trừ ngược. */
export function cashBySeller(money: { at: string; amount: number; seller: string }[], from: string, to: string) {
  const by = new Map<string, number>();
  for (const m of money) {
    const day = vnDay(m.at);
    if (day >= from && day <= to) by.set(m.seller, (by.get(m.seller) ?? 0) + m.amount);
  }
  return by;
}

/** Hoa hồng theo Sales. `money` = tiền ở thẻ (`cardCash`). */
export const salesCommission = (money: Parameters<typeof cashBySeller>[0], from: string, to: string) =>
  new Map([...cashBySeller(money, from, to)].map(([seller, paid]) => [seller, Math.round(paid * SALES_RATE)]));

/** Chia an toàn: thiếu số hoặc mẫu 0 → null ("—"). */
export const ratio = (a: number | null, b: number | null) =>
  a != null && b ? a / b : null;

const sum = (rows: DayRow[], k: keyof Base) =>
  rows.some((r) => r[k] == null) ? null : rows.reduce((s, r) => s + (r[k] as number), 0);

/** Tổng các chỉ số của các dòng (1 dòng = chỉ số của chính ngày đó). `currency` = loại tiền của Chi tiêu, `rate` = tỷ giá, cần cho %Ads. */
export function totals(rows: DayRow[], currency?: string | null, rate = FALLBACK_RATE): Totals {
  const spend = sum(rows, "spend");
  const messages = sum(rows, "messages");
  const data = sum(rows, "data");
  const bookings = sum(rows, "bookings");
  const due = sum(rows, "due");
  const arrivals = sum(rows, "arrivals");
  const revenue = sum(rows, "revenue");
  return {
    spend,
    messages,
    costPerMessage: ratio(spend, messages),
    costPerBooking: ratio(spend, bookings),
    costPerVisit: ratio(spend, due),
    costPerArrival: ratio(spend, arrivals),
    data,
    // Chi tiêu / Doanh số, đổi về cùng loại tiền; chưa có doanh số → null.
    adsPct: revenue != null && revenue > 0 ? ratio(convertMoney(spend, currency, IDR_CURRENCY, rate), revenue) : null,
    bookings,
    newBookings: sum(rows, "newBookings"),
    deposits: sum(rows, "deposits"),
    due,
    newDue: sum(rows, "newDue"),
    scheduled: sum(rows, "scheduled"),
    arrivals,
    cancelled: sum(rows, "cancelled"),
    rescheduled: sum(rows, "rescheduled"),
    noShows: sum(rows, "noShows"),
    purchases: sum(rows, "purchases"),
    avgOrder: ratio(revenue, sum(rows, "cards")),
    revenue,
    paid: sum(rows, "paid"),
    collected: sum(rows, "collected"),
    debt: sum(rows, "debt"),
  };
}

/** % thay đổi so với kỳ trước; kỳ trước 0/thiếu → null (không hiện). */
export function change(cur: number | null, prev: number | null): number | null {
  if (cur == null || prev == null || prev === 0) return null;
  return (cur - prev) / prev;
}
