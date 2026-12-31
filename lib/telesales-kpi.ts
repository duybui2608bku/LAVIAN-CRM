/**
 * Tab KPI của trang Hiệu suất cá nhân (openspec `telesales-kpi-tab`) — hàm thuần, có test.
 *  - Tin nhắn mới: cả đội = tin nhắn quảng cáo Facebook, từng người = khách mới SMAX (Facebook không chia theo nhân viên); Booking = lịch TẠO trong tháng.
 *  - Lịch hẹn, Khách đến = mọi lịch có NGÀY HẸN trong tháng, kể cả Booking tháng trước (như ô số ở /reports). Khác tab Tổng quan:
 *    ở đó Lịch hẹn là con của Booking, nên không bao giờ đạt được mục tiêu Lịch hẹn cao hơn mục tiêu Booking.
 *  - Mục tiêu cả đội (`staff_id` null) và từng người lưu riêng; tháng chưa đặt lấy tháng gần nhất trước đó.
 *  - Hoa hồng (chủ dự án chốt 31/12/2026) = 1 mức theo tỉ lệ Khách đến / Tin nhắn mới của từng người × mọi khách đến của người đó;
 *    thưởng cùng ngày = khách đặt và đến trong cùng ngày. Cả đội = cộng từng người, không tính theo tỉ lệ chung.
 *  - Điểm KPI = trung bình % đạt của các chỉ số có mục tiêu, mỗi chỉ số tối đa 100%.
 */
import { dayInRange, isArrived, vnDay } from "./kpi.ts";
import { ratio } from "./reports.ts";

export const KPI_METRICS = ["messages", "bookings", "scheduled", "arrived", "arrivedRate"] as const;
export type KpiMetric = (typeof KPI_METRICS)[number];
export const isKpiMetric = (key: string): key is KpiMetric => (KPI_METRICS as readonly string[]).includes(key);

export type KpiCounts = {
  bookings: number; scheduled: number; arrived: number;
  /** Trong số Khách đến: lịch tạo đúng ngày hẹn. */
  sameDay: number;
  /** Trong số Lịch hẹn: quá giờ hẹn mà khách chưa đến (`todoOf`). */
  late: number;
};
/** null = chưa có số tin nhắn (SMAX hoặc Facebook lỗi). */
export type KpiValues = Record<KpiMetric, number | null>;
export type KpiTargets = Partial<Record<KpiMetric, number>>;
/** 1 dòng `telesales_kpis`; `month` = ngày 1, `staff_id` null = cả đội, `target` null = từ tháng đó thôi đặt. */
export type KpiTargetRow = { month: string; staff_id: string | null; metric: string; target: number | null };

export type KpiAppointment = { id: string; created_at: string; scheduled_at: string; visit_status: string; booking_confirm: string; staff_id: string | null };

/** Việc cần làm của 1 lịch chưa đến: `late` = quá giờ hẹn, gọi lại khách; `confirm` = sắp tới mà chưa xác nhận. */
export const TODOS = ["late", "confirm"] as const;
export type Todo = (typeof TODOS)[number];
export function todoOf(a: { scheduled_at: string; visit_status: string; booking_confirm: string }, now: number): Todo | null {
  if (a.visit_status !== "waiting") return null;
  if (Date.parse(a.scheduled_at) < now) return "late";
  return a.booking_confirm === "confirmed" ? null : "confirm";
}

const none = (): KpiCounts => ({ bookings: 0, scheduled: 0, arrived: 0, sameDay: 0, late: 0 });

/** Đếm cả đội (gồm lịch chưa gán ai) và từng người. */
export function countKpi(appointments: readonly KpiAppointment[], from: string, to: string, now: number) {
  const total = none();
  const byStaff: Record<string, KpiCounts> = {};
  // Lịch trùng id (có lịch mới chen vào giữa 2 lô đang đọc) chỉ đếm 1 lần.
  for (const a of new Map(appointments.map((x) => [x.id, x])).values()) {
    const booked = dayInRange(a.created_at, from, to);
    const scheduled = dayInRange(a.scheduled_at, from, to);
    for (const s of a.staff_id ? [total, (byStaff[a.staff_id] ??= none())] : [total]) {
      if (booked) s.bookings++;
      if (scheduled) s.scheduled++;
      if (scheduled && todoOf(a, now) === "late") s.late++;
      if (scheduled && isArrived(a.visit_status)) {
        s.arrived++;
        if (vnDay(a.created_at) === vnDay(a.scheduled_at)) s.sameDay++;
      }
    }
  }
  return { total, byStaff };
}

export const kpiValues = (counts: KpiCounts | undefined, messages: number | null): KpiValues => {
  const { bookings, scheduled, arrived } = counts ?? none();
  return { messages, bookings, scheduled, arrived, arrivedRate: ratio(arrived, messages) };
};

/** Mức hoa hồng mỗi khách đến (Rupiah), từ cao xuống. `over` = phải vượt hẳn mốc phần trăm, còn lại đạt mốc là được. */
export const COMMISSION_TIERS = [
  { key: "over15", pct: 15, over: true, amount: 100_000 },
  { key: "from12", pct: 12, over: false, amount: 60_000 },
  { key: "from10", pct: 10, over: false, amount: 40_000 },
  { key: "over8", pct: 8, over: true, amount: 30_000 },
  { key: "from5", pct: 5, over: false, amount: 20_000 },
  { key: "under5", pct: 0, over: false, amount: 0 },
] as const;
export const SAME_DAY_BONUS = 50_000;

/** Nhân chéo thay vì chia, để tỉ lệ đúng ngay mốc (8%, 15%) không lệch vì sai số số thực. */
export function commissionRate(arrived: number, messages: number): number {
  if (messages <= 0) return 0;
  return COMMISSION_TIERS.find((t) => (t.over ? arrived * 100 > t.pct * messages : arrived * 100 >= t.pct * messages))!.amount;
}

/** `rate`, `commission` null = chưa có số tin nhắn SMAX. */
export type Income = { rate: number | null; commission: number | null; bonus: number };
export function incomeOf(counts: KpiCounts | undefined, messages: number | null): Income {
  const { arrived, sameDay } = counts ?? none();
  const rate = messages == null ? null : commissionRate(arrived, messages);
  return { rate, commission: rate == null ? null : rate * arrived, bonus: sameDay * SAME_DAY_BONUS };
}

/** Mục tiêu có hiệu lực ở tháng `month` (ngày 1) của 1 người, hoặc cả đội (`staffId` null). */
export function kpiTargets(rows: readonly KpiTargetRow[], staffId: string | null, month: string): KpiTargets {
  const latest = new Map<string, KpiTargetRow>();
  for (const r of rows) {
    if (r.staff_id === staffId && r.month <= month && r.month >= (latest.get(r.metric)?.month ?? "")) latest.set(r.metric, r);
  }
  return Object.fromEntries([...latest.values()].filter((r) => isKpiMetric(r.metric) && r.target != null).map((r) => [r.metric, r.target]));
}

/** null = chưa đặt mục tiêu nào, hoặc còn chỉ số chưa có số (SMAX lỗi): không chấm thiếu. */
export function kpiScore(values: KpiValues, targets: KpiTargets): number | null {
  const set = KPI_METRICS.filter((k) => targets[k]);
  if (!set.length || set.some((k) => values[k] == null)) return null;
  return (set.reduce((sum, k) => sum + Math.min(values[k]! / targets[k]!, 1), 0) / set.length) * 100;
}
