/**
 * Báo cáo Leader Telesales (/reports/telesales) — hàm thuần, có test (lib/telesales-report.test.ts).
 * Ngày là chuỗi `YYYY-MM-DD` theo giờ VN/WIB (UTC+7). Không import runtime từ file khác (node --test).
 *
 * Định nghĩa (kỳ = [from, to]):
 *  - Booking       = lịch có NGÀY TẠO trong kỳ.
 *  - Booking mới   = booking mà khách được TẠO trong kỳ.
 *  - Đã xác nhận / Khách hủy / Đổi lịch = booking theo `confirmStatus` (Huỷ / Đổi lịch = visit_status) — lib/kpi.ts.
 *  - Lịch hẹn      = trong số Booking của kỳ, lịch có NGÀY HẸN cũng trong kỳ (`scheduledIn`, chủ dự án chốt 30/12/2026).
 *  - Đã đến (thẻ số liệu, biểu đồ) = mọi lịch có NGÀY HẸN trong kỳ mà khách đã đến, kể cả Booking từ kỳ trước.
 *    Khách đến (bảng nhân viên) = trong số Lịch hẹn, đã đến — nên có thể thấp hơn thẻ Đã đến.
 *  - Đến trong ngày = khách đến mà lịch được TẠO đúng ngày hẹn (đặt và đến cùng ngày) — nằm trong Khách đến.
 *  - Data (cột Tin nhắn mới) = khách mới trong kỳ mang tag tên nhân viên trên SMAX (tải riêng: /api/telesales-data).
 *  - Follow-up (cột Tin nhắn cũ) = khách cũ mang tag tên đó, trong kỳ có tin nhắn hoặc gắn tag Booking / đã đến (cột Khách cũ của Báo cáo SMAX).
 *  - Bảng nhân viên (openspec telesales-table-groups, chủ dự án chốt 29/12/2026): Booking mới, Đến trong ngày chia Data; Booking cũ
 *    (Booking − Booking mới) chia Follow-up; Tổng Booking chia Data + Follow-up. Mỗi lịch hẹn đúng 1 kết quả: đến / huỷ / đổi lịch /
 *    chưa đến (gồm lịch chưa tới giờ), chia Lịch hẹn. Khách mua = khách đến mà lịch có thẻ (`soldAppointmentIds`), chia Khách đến.
 *    Cột cuối Khách đến / Data = Khách đến chia Data (openspec telesales-arrived-data).
 */
import { addDays } from "./date-presets.ts";
import { confirmStatus, isArrived, scheduledIn, vnDay } from "./kpi.ts";
import { staffAlias, type StaffSmax } from "./smax-inbox.ts";

export { vnDay };

export type TelesalesAppointment = {
  id: string;
  created_at: string;
  scheduled_at: string;
  booking_confirm: string;
  visit_status: string;
  staff_id: string | null;
  customer: { created_at: string; source: string | null };
};

export type TelesalesStaff = { id: string; user_name: string; avatar_url: string | null };

export type PeriodStats = {
  /** Tin nhắn FB Ads; null = FB lỗi. */
  messages: number | null;
  bookings: number;
  newBookings: number;
  confirmed: number;
  cancelled: number;
  rescheduled: number;
  scheduled: number;
  arrived: number;
  arrivedSameDay: number;
};

export type DayStat = { date: string; bookings: number; newBookings: number; arrived: number };
/** Nguồn cố định thứ tự (màu theo nguồn, không theo hạng). */
export const BOOKING_SOURCES = ["instagrams", "whatsapp", "other"] as const;
export type BookingSource = (typeof BOOKING_SOURCES)[number];

const COUNT_KEYS = ["bookings", "newBookings", "scheduled", "arrived", "arrivedSameDay", "bought", "cancelled", "rescheduled", "waiting"] as const;
export type StaffCounts = Record<(typeof COUNT_KEYS)[number], number>;
export type StaffPerf = StaffCounts & {
  id: string;
  name: string;
  avatar_url: string | null;
};
/** `data`, `followUp` null = tên không có tag trên SMAX, hoặc chưa tải được. */
export type StaffRow = StaffPerf & { [K in keyof StaffSmax]: number | null };

export type TelesalesReportData = {
  cur: PeriodStats;
  prev: PeriodStats;
  days: DayStat[];
  sources: Record<BookingSource, number>;
  /** Chỉ người trong danh sách Telesales: lịch chưa gán / của người khác không vào bảng, nên tổng có thể thấp hơn thẻ số liệu. */
  staff: StaffPerf[];
};

/** Khách đã đến và lịch được tạo đúng ngày hẹn. */
const isSameDayArrival = (a: TelesalesAppointment) =>
  isArrived(a.visit_status) && vnDay(a.created_at) === vnDay(a.scheduled_at);

const inPeriod = (day: string, from: string, to: string) => day >= from && day <= to;

function periodStats(
  appts: readonly TelesalesAppointment[],
  fb: ReadonlyMap<string, number> | null,
  from: string,
  to: string,
): PeriodStats {
  const s: PeriodStats = {
    messages: null,
    bookings: 0,
    newBookings: 0,
    confirmed: 0,
    cancelled: 0,
    rescheduled: 0,
    scheduled: 0,
    arrived: 0,
    arrivedSameDay: 0,
  };
  if (fb) {
    s.messages = 0;
    for (const [day, n] of fb) if (inPeriod(day, from, to)) s.messages += n;
  }
  for (const a of appts) {
    if (inPeriod(vnDay(a.created_at), from, to)) {
      s.bookings++;
      if (inPeriod(vnDay(a.customer.created_at), from, to)) s.newBookings++;
      const confirm = confirmStatus(a);
      if (confirm === "confirmed") s.confirmed++;
      else if (confirm === "cancelled") s.cancelled++;
      else if (confirm === "rescheduled") s.rescheduled++;
    }
    if (scheduledIn(a, from, to)) s.scheduled++;
    if (inPeriod(vnDay(a.scheduled_at), from, to)) {
      if (isArrived(a.visit_status)) s.arrived++;
      if (isSameDayArrival(a)) s.arrivedSameDay++;
    }
  }
  return s;
}

export const sourceOf = (s: string | null): BookingSource =>
  s === "instagrams" || s === "whatsapp" ? s : "other";

export type BookingDetail = { created_at: string; customer: TelesalesAppointment["customer"] | null };

export function bookingBreakdown(rows: readonly BookingDetail[], from: string, to: string) {
  const sources: Record<BookingSource, number> = { instagrams: 0, whatsapp: 0, other: 0 };
  const customers = { fresh: 0, returning: 0, unknown: 0 };
  for (const r of rows) {
    if (!inPeriod(vnDay(r.created_at), from, to)) continue;
    sources[sourceOf(r.customer?.source ?? null)]++;
    if (!r.customer?.created_at) customers.unknown++;
    else if (inPeriod(vnDay(r.customer.created_at), from, to)) customers.fresh++;
    else customers.returning++;
  }
  return { sources, customers };
}

export function buildTelesalesReport(input: {
  from: string;
  to: string;
  prev: { from: string; to: string };
  appointments: readonly TelesalesAppointment[];
  /** Tin nhắn FB theo ngày; null = FB lỗi. */
  fb: ReadonlyMap<string, number> | null;
  staff: readonly TelesalesStaff[];
  /** Id các lịch đã bán thẻ. */
  sold: ReadonlySet<string>;
}): TelesalesReportData {
  const { from, to, appointments } = input;
  // Lịch trùng id (có lịch mới chen vào giữa 2 lô đang đọc) chỉ đếm 1 lần.
  const appts = [...new Map(appointments.map((a) => [a.id, a])).values()];

  const days: DayStat[] = [];
  const dayIndex = new Map<string, DayStat>();
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const row = { date: d, bookings: 0, newBookings: 0, arrived: 0 };
    days.push(row);
    dayIndex.set(d, row);
  }

  const sources: Record<BookingSource, number> = { instagrams: 0, whatsapp: 0, other: 0 };
  const counts = new Map<string, StaffCounts>(input.staff.map((s) => [s.id, sumCounts([])]));

  for (const a of appts) {
    const perf = a.staff_id ? counts.get(a.staff_id) : undefined;
    const created = vnDay(a.created_at);
    if (inPeriod(created, from, to)) {
      const day = dayIndex.get(created)!;
      const isNew = inPeriod(vnDay(a.customer.created_at), from, to);
      day.bookings++;
      if (isNew) day.newBookings++;
      sources[sourceOf(a.customer.source)]++;
      if (perf) {
        perf.bookings++;
        if (isNew) perf.newBookings++;
      }
    }
    const scheduled = vnDay(a.scheduled_at);
    if (inPeriod(scheduled, from, to) && isArrived(a.visit_status)) dayIndex.get(scheduled)!.arrived++;
    // Kết quả là con của Lịch hẹn, Lịch hẹn là con của Booking.
    if (perf && scheduledIn(a, from, to)) {
      perf.scheduled++;
      if (isArrived(a.visit_status)) {
        perf.arrived++;
        if (isSameDayArrival(a)) perf.arrivedSameDay++;
        if (input.sold.has(a.id)) perf.bought++;
      } else perf[a.visit_status === "cancelled" || a.visit_status === "rescheduled" ? a.visit_status : "waiting"]++;
    }
  }

  return {
    cur: periodStats(appts, input.fb, from, to),
    prev: periodStats(appts, input.fb, input.prev.from, input.prev.to),
    days,
    sources,
    staff: input.staff.map((s) => ({ id: s.id, name: s.user_name, avatar_url: s.avatar_url, ...counts.get(s.id)! })),
  };
}

/** Gắn số khách SMAX (theo tag tên) vào từng nhân viên; null = chưa có số SMAX. */
export const withData = (staff: readonly StaffPerf[], smax: Readonly<Record<string, StaffSmax>> | null): StaffRow[] =>
  staff.map((s) => ({ ...s, data: null, followUp: null, ...smax?.[staffAlias(s.name) ?? ""] }));

/** Có số liệu trong kỳ: có đặt lịch, có lịch hẹn (kể cả khách không đến), hoặc có Data. Không có gì thì bảng ẩn nhân viên đó. */
export const hasActivity = (s: StaffRow) => s.bookings > 0 || s.scheduled > 0 || (s.data ?? 0) > 0;

/** Dưới mức này so với người cao nhất thì coi là chênh quá xa. */
const TINY_SHARE = 0.05;
const VOLUMES = [(s: StaffRow) => s.data ?? 0, (s: StaffRow) => s.bookings, (s: StaffRow) => s.scheduled];

/**
 * Người hiện trong bảng: bỏ người mà cả Data, Booking và lịch hẹn đều dưới 5% của người cao nhất
 * (1 khách, 1 Booking thành 100%, không so được với người có hàng trăm khách). Dòng Tổng vẫn tính đủ mọi người.
 */
export function comparableStaff(staff: readonly StaffRow[]): StaffRow[] {
  const tops = VOLUMES.map((v) => Math.max(0, ...staff.map(v)));
  return staff.filter((s) => VOLUMES.some((v, i) => v(s) > 0 && v(s) >= tops[i] * TINY_SHARE));
}

const sumCounts = (staff: readonly StaffCounts[]) =>
  Object.fromEntries(COUNT_KEYS.map((k) => [k, staff.reduce((n, s) => n + s[k], 0)])) as StaffCounts;

/**
 * Tổng bảng nhân viên. Data, Follow-up = tổng các NV có tag SMAX (null nếu không ai có số); `tagged` = số liệu của chính
 * các NV đó, dùng làm tử số khi chia cho khách SMAX → tỉ lệ dòng Tổng không bị NV không có tag làm lệch.
 */
export function staffTotals(staff: readonly StaffRow[]) {
  const tagged = staff.filter((s) => s.data != null);
  return {
    ...sumCounts(staff),
    data: tagged.length ? tagged.reduce((n, s) => n + s.data!, 0) : null,
    followUp: tagged.length ? tagged.reduce((n, s) => n + (s.followUp ?? 0), 0) : null,
    tagged: sumCounts(tagged),
  };
}
