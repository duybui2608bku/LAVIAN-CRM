/**
 * Ô số và KPI của trang Báo cáo (openspec `reports-overview-kpi`) — hàm thuần, có test.
 * KPI lưu theo tháng ở bảng `report_kpis`; tháng chưa đặt lấy tháng gần nhất trước đó.
 */
import { addDays } from "./date-presets.ts";
import { dayCount, ratio, type Metric, type Totals } from "./reports.ts";

/** Chỉ số ghép từ 2 tổng của kỳ: [tử, mẫu]. */
const RATIOS = {
  arrivalRate: ["arrivals", "messages"],
  showRate: ["arrivals", "due"],
  closeRate: ["purchases", "arrivals"],
  buyRate: ["purchases", "messages"],
  collectedRate: ["collected", "revenue"],
  revenuePerArrival: ["revenue", "arrivals"],
} as const satisfies Record<string, readonly [Metric, Metric]>;
export type Stat = Metric | keyof typeof RATIOS | "mer";
export type Stats = Record<Stat, number | null>;

/** Mọi ô số của kỳ: tổng + chỉ số ghép. MER = Doanh thu / Chi tiêu (đã cùng loại tiền trong %Ads). */
export function statsOf(t: Totals): Stats {
  const ratios = Object.fromEntries(Object.entries(RATIOS).map(([k, [a, b]]) => [k, ratio(t[a], t[b])])) as Record<keyof typeof RATIOS, number | null>;
  return { ...t, ...ratios, mer: ratio(1, t.adsPct) };
}

/**
 * Chỉ số đặt được KPI, theo nhóm trong form. `total` = cộng dồn cả tháng (xem kỳ ngắn hơn thì chia theo ngày), còn lại so thẳng.
 * `down` = càng thấp càng tốt. Tiền luôn là Rupiah, phần trăm lưu dạng 0,12.
 */
type Kpi = { team: "marketing" | "tele" | "sales"; unit: "count" | "money" | "pct" | "times"; total?: true; down?: true };
export const KPIS = {
  revenue: { team: "sales", unit: "money", total: true },
  collected: { team: "sales", unit: "money", total: true },
  purchases: { team: "sales", unit: "count", total: true },
  closeRate: { team: "sales", unit: "pct" },
  avgOrder: { team: "sales", unit: "money" },
  revenuePerArrival: { team: "sales", unit: "money" },
  collectedRate: { team: "sales", unit: "pct" },
  buyRate: { team: "sales", unit: "pct" },
  data: { team: "tele", unit: "count", total: true },
  bookings: { team: "tele", unit: "count", total: true },
  deposits: { team: "tele", unit: "count", total: true },
  scheduled: { team: "tele", unit: "count", total: true },
  arrivals: { team: "tele", unit: "count", total: true },
  arrivalRate: { team: "tele", unit: "pct" },
  showRate: { team: "tele", unit: "pct" },
  spend: { team: "marketing", unit: "money", total: true, down: true },
  messages: { team: "marketing", unit: "count", total: true },
  costPerMessage: { team: "marketing", unit: "money", down: true },
  costPerBooking: { team: "marketing", unit: "money", down: true },
  costPerArrival: { team: "marketing", unit: "money", down: true },
  costPerPurchase: { team: "marketing", unit: "money", down: true },
  adsPct: { team: "marketing", unit: "pct", down: true },
  mer: { team: "marketing", unit: "times" },
} as const satisfies Partial<Record<Stat, Kpi>>;
export type KpiKey = keyof typeof KPIS;
export const KPI_KEYS = Object.keys(KPIS) as KpiKey[];
export const kpiDef = (key: KpiKey): Kpi => KPIS[key];
export const isKpi = (key: string): key is KpiKey => Object.hasOwn(KPIS, key);

/** 1 dòng `report_kpis`; `month` = ngày 1 của tháng, `target` null = từ tháng đó thôi đặt KPI. */
export type KpiRow = { month: string; metric: string; target: number | null };
export type Targets = Partial<Record<KpiKey, number>>;

export const monthOf = (ymd: string) => `${ymd.slice(0, 7)}-01`;
export function monthEnd(ymd: string) {
  const [y, m] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

/** KPI có hiệu lực ở tháng `month` (ngày 1): dòng mới nhất tới tháng đó của từng chỉ số. */
export function targetsOf(rows: readonly KpiRow[], month: string): Targets {
  const latest = new Map<string, KpiRow>();
  for (const r of rows) {
    if (r.month <= month && r.month >= (latest.get(r.metric)?.month ?? "")) latest.set(r.metric, r);
  }
  return Object.fromEntries([...latest.values()].filter((r) => isKpi(r.metric) && r.target != null).map((r) => [r.metric, r.target]));
}

/** Mục tiêu của 1 chỉ số cho kỳ [from, to]. Cộng dồn: mỗi tháng góp phần theo số ngày; có tháng chưa đặt → null. */
export function targetFor(rows: readonly KpiRow[], key: KpiKey, from: string, to: string): number | null {
  if (!kpiDef(key).total) return targetsOf(rows, monthOf(to))[key] ?? null;
  let sum = 0;
  for (let start = from; start <= to;) {
    const end = monthEnd(start);
    const month = targetsOf(rows, monthOf(start))[key];
    if (month == null) return null;
    sum += (month * dayCount(start, end < to ? end : to)) / dayCount(monthOf(start), end);
    start = addDays(end, 1);
  }
  return sum;
}

/** So với KPI: `met` = đạt; `share` = số thật / mục tiêu, làm tròn xuống phần trăm nguyên để 99,6% không hiện thành 100%. */
export function kpiResult(key: KpiKey, value: number, target: number) {
  const share = value / target;
  return { met: kpiDef(key).down ? share <= 1 : share >= 1, share: Math.floor(share * 100 + 1e-9) / 100 };
}

/** Doanh thu tháng so với KPI, tính tới `asOf` (hôm nay, hoặc ngày cuối của tháng đã qua). */
export function monthProgress(revenue: number, target: number | null, asOf: string) {
  const days = dayCount(monthOf(asOf), monthEnd(asOf));
  const passed = Number(asOf.slice(8));
  const left = days - passed;
  const missing = target == null ? null : Math.max(target - revenue, 0);
  return {
    left,
    time: passed / days,
    share: target == null ? null : revenue / target,
    missing,
    perDay: missing != null && left ? missing / left : null,
    forecast: (revenue / passed) * days,
  };
}
