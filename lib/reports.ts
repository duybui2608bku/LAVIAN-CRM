/**
 * Báo cáo /reports — hàm thuần (dùng được cả server lẫn client, có test).
 * Ngày là chuỗi `YYYY-MM-DD` theo giờ VN/WIB (UTC+7), số học Date.UTC — không dính timezone máy.
 * Định nghĩa Đặt cọc / Đặt lịch: lib/kpi.ts (dùng chung với Báo cáo Telesales + pipeline /customers).
 */
import { convertMoney, IDR_CURRENCY } from "./currency.ts";
import { addDays } from "./date-presets.ts";
import { hasDeposit, vnDay } from "./kpi.ts";

export { vnDay };

/** Mọi chỉ số, theo thứ tự cột bảng ngày. Thứ tự ô số: `MONEY_ROW`, `VISIT_ROW` ở reports-view.tsx. */
export const METRICS = [
  "spend",
  "messages",
  "costPerMessage",
  "data",
  "adsPct",
  "bookings",
  "deposits",
  "arrivals",
  "arrivedSameDay",
  "purchases",
  "avgOrder",
  "revenue",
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

/** Chỉ số tiền theo currency FB; doanh thu, trung bình đơn là Rupiah (`IDR_MONEY`). */
export const AD_MONEY: ReadonlySet<Metric> = new Set(["spend", "costPerMessage"]);
export const IDR_MONEY: ReadonlySet<Metric> = new Set(["avgOrder", "revenue"]);
/** Chỉ số chi phí: giảm = tốt. */
export const LOWER_IS_BETTER: ReadonlySet<Metric> = new Set(["costPerMessage", "adsPct"]);

/** Dòng 1 ngày. `null` = nguồn lỗi. */
export type DayRow = {
  date: string;
  spend: number | null;
  messages: number | null;
  data: number | null;
  deposits: number | null;
  bookings: number | null;
  arrivals: number | null;
  /** Trong số Đã đến: lịch được tạo đúng ngày hẹn. */
  arrivedSameDay: number | null;
  purchases: number | null;
  revenue: number | null;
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
  /** Khách tạo trong khoảng (Data); Đặt cọc = trong số đó có tiền cọc > 0. null = DB lỗi. */
  customers: { id: string; created_at: string; deposit_amount: number | null }[] | null;
  /** Lịch hẹn (ngày tạo) — Đặt lịch = số lịch TẠO trong ngày. null = DB lỗi. */
  appointments: { created_at: string }[] | null;
  /** Lịch khách đã đến (theo ngày hẹn). null = DB lỗi. */
  arrivals: { scheduled_at: string; created_at: string }[] | null;
  /** Thẻ chưa huỷ (theo ngày tạo) — Mua. null = DB lỗi. */
  purchases: { created_at: string }[] | null;
  /** Tiền thu ở thẻ liệu trình (thẻ chưa huỷ): cọc trừ vào thẻ theo giờ bán thẻ + từng lần thu (âm = hoàn) theo giờ thu. */
  money: { at: string; amount: number }[] | null;
};

/** Dựng dòng theo ngày cho khoảng [from, to] (tăng dần). Đặt cọc tính trong số Data của ngày; Đặt lịch = lịch tạo trong ngày. */
export function buildDays(from: string, to: string, src: ReportSources): DayRow[] {
  const rows = new Map<string, DayRow>();
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const fb = src.fb?.get(d);
    rows.set(d, {
      date: d,
      spend: src.fb ? (fb?.spend ?? 0) : null,
      messages: src.fb ? (fb?.messages ?? 0) : null,
      data: src.customers ? 0 : null,
      deposits: src.customers ? 0 : null,
      bookings: src.appointments ? 0 : null,
      arrivals: src.arrivals ? 0 : null,
      arrivedSameDay: src.arrivals ? 0 : null,
      purchases: src.purchases ? 0 : null,
      revenue: src.money ? 0 : null,
    });
  }
  for (const c of src.customers ?? []) {
    const row = rows.get(vnDay(c.created_at));
    if (!row) continue;
    row.data! += 1;
    if (hasDeposit(c.deposit_amount)) row.deposits! += 1;
  }
  const tally = (key: "bookings" | "arrivals" | "arrivedSameDay" | "purchases", times: string[]) => {
    for (const at of times) {
      const row = rows.get(vnDay(at));
      if (row) row[key]! += 1;
    }
  };
  tally("bookings", (src.appointments ?? []).map((a) => a.created_at));
  tally("arrivals", (src.arrivals ?? []).map((a) => a.scheduled_at));
  tally("arrivedSameDay", (src.arrivals ?? []).filter((a) => vnDay(a.created_at) === vnDay(a.scheduled_at)).map((a) => a.scheduled_at));
  tally("purchases", (src.purchases ?? []).map((c) => c.created_at));
  for (const m of src.money ?? []) {
    const row = rows.get(vnDay(m.at));
    if (row) row.revenue! += m.amount;
  }
  return [...rows.values()];
}

/** Hoa hồng Sales = 0,5% tiền thực thu của thẻ (chủ dự án chốt 25/12/2026); thẻ tính cho ai: `cardSeller` (lib/sales-report.ts). */
export const SALES_RATE = 0.005;

/** Tiền thực thu theo Sales trong kỳ [from, to] (ngày VN): cọc trừ vào thẻ + các lần thu; hoàn tiền (âm) trừ ngược. */
export function salesCommission(money: { at: string; amount: number; seller: string }[], from: string, to: string) {
  const by = new Map<string, number>();
  for (const m of money) {
    const day = vnDay(m.at);
    if (day >= from && day <= to) by.set(m.seller, (by.get(m.seller) ?? 0) + m.amount);
  }
  return [...by].map(([seller, collected]) => ({ seller, collected, commission: Math.round(collected * SALES_RATE) }))
    .sort((a, b) => b.collected - a.collected);
}

/** Chia an toàn: thiếu số hoặc mẫu 0 → null ("—"). */
export const ratio = (a: number | null, b: number | null) =>
  a != null && b ? a / b : null;

const sum = (rows: DayRow[], k: keyof Base) =>
  rows.some((r) => r[k] == null) ? null : rows.reduce((s, r) => s + (r[k] as number), 0);

/** Tổng các chỉ số của các dòng (1 dòng = chỉ số của chính ngày đó). `currency` = loại tiền của Chi tiêu, cần cho %Ads. */
export function totals(rows: DayRow[], currency?: string | null): Totals {
  const spend = sum(rows, "spend");
  const messages = sum(rows, "messages");
  const data = sum(rows, "data");
  const purchases = sum(rows, "purchases");
  const revenue = sum(rows, "revenue");
  return {
    spend,
    messages,
    costPerMessage: ratio(spend, messages),
    data,
    // Chi tiêu / Doanh thu, đổi về cùng loại tiền; chưa có doanh thu (hoặc âm do hoàn tiền) → null.
    adsPct: revenue != null && revenue > 0 ? ratio(convertMoney(spend, currency, IDR_CURRENCY), revenue) : null,
    bookings: sum(rows, "bookings"),
    deposits: sum(rows, "deposits"),
    arrivals: sum(rows, "arrivals"),
    arrivedSameDay: sum(rows, "arrivedSameDay"),
    purchases,
    avgOrder: ratio(revenue, purchases),
    revenue,
  };
}

/** % thay đổi so với kỳ trước; kỳ trước 0/thiếu → null (không hiện). */
export function change(cur: number | null, prev: number | null): number | null {
  if (cur == null || prev == null || prev === 0) return null;
  return (cur - prev) / prev;
}
