/**
 * Báo cáo Leader Telesales (/reports/telesales) — hàm thuần, có test (lib/telesales-report.test.ts).
 * Ngày là chuỗi `YYYY-MM-DD` theo giờ VN/WIB (UTC+7). Không import runtime từ file khác (node --test).
 *
 * Định nghĩa (kỳ = [from, to]):
 *  - Booking       = lịch có NGÀY TẠO trong kỳ.
 *  - Booking mới   = booking mà khách được TẠO trong kỳ.
 *  - Đã xác nhận / Khách hủy / Đổi lịch = booking theo `confirmStatus` (Huỷ / Đổi lịch = visit_status) — lib/kpi.ts.
 *  - Lịch hẹn      = lịch có NGÀY HẸN trong kỳ; Khách đến = trong số đó đã đến (`isArrived`).
 *  - Đến trong ngày = khách đến mà lịch được TẠO đúng ngày hẹn (đặt và đến cùng ngày) — nằm trong Khách đến.
 *  - Show-up       = Khách đến / Lịch hẹn.
 */
import { addDays } from "./date-presets.ts";
import { confirmStatus, isArrived, vnDay } from "./kpi.ts";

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

export type TelesalesStaff = { id: string; user_name: string; avatar_url: string | null; smax_user_id: string | null };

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

export type StaffCounts = { bookings: number; newBookings: number; scheduled: number; arrived: number; arrivedSameDay: number };
export type StaffPerf = StaffCounts & {
  id: string;
  name: string;
  avatar_url: string | null;
  /** Hội thoại xử lý trên SMAX; null = chưa ghép ID SMAX hoặc SMAX lỗi. */
  conversations: number | null;
};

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
    if (inPeriod(vnDay(a.scheduled_at), from, to)) {
      s.scheduled++;
      if (isArrived(a.visit_status)) s.arrived++;
      if (isSameDayArrival(a)) s.arrivedSameDay++;
    }
  }
  return s;
}

const sourceOf = (s: string | null): BookingSource =>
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
  /** Hội thoại SMAX theo user_id; null = SMAX lỗi. */
  handled: ReadonlyMap<string, number> | null;
  staff: readonly TelesalesStaff[];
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
  const counts = new Map<string, StaffCounts>(input.staff.map((s) => [s.id, { bookings: 0, newBookings: 0, scheduled: 0, arrived: 0, arrivedSameDay: 0 }]));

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
    if (inPeriod(scheduled, from, to)) {
      if (perf) perf.scheduled++;
      if (isArrived(a.visit_status)) {
        if (perf) {
          perf.arrived++;
          if (isSameDayArrival(a)) perf.arrivedSameDay++;
        }
        dayIndex.get(scheduled)!.arrived++;
      }
    }
  }

  return {
    cur: periodStats(appts, input.fb, from, to),
    prev: periodStats(appts, input.fb, input.prev.from, input.prev.to),
    days,
    sources,
    staff: input.staff.map((s) => ({
      id: s.id,
      name: s.user_name,
      avatar_url: s.avatar_url,
      conversations: s.smax_user_id && input.handled ? (input.handled.get(s.smax_user_id) ?? 0) : null,
      ...counts.get(s.id)!,
    })),
  };
}

/** Có số liệu trong kỳ: có đặt lịch, có lịch hẹn (kể cả khách không đến) hoặc có hội thoại. Không có gì thì bảng ẩn nhân viên đó. */
export const hasActivity = (s: StaffPerf) => s.bookings > 0 || s.scheduled > 0 || (s.conversations ?? 0) > 0;

/**
 * Tổng bảng nhân viên. Hội thoại = tổng các NV đã ghép SMAX (null nếu không ai có số);
 * `convBookings` = booking của chính các NV đó → tỉ lệ đặt lịch dòng Tổng không bị NV chưa ghép làm lệch.
 */
export function staffTotals(staff: readonly StaffPerf[]) {
  const withConv = staff.filter((s) => s.conversations != null);
  return {
    conversations: withConv.length ? withConv.reduce((n, s) => n + s.conversations!, 0) : null,
    convBookings: withConv.reduce((n, s) => n + s.bookings, 0),
    bookings: staff.reduce((n, s) => n + s.bookings, 0),
    newBookings: staff.reduce((n, s) => n + s.newBookings, 0),
    scheduled: staff.reduce((n, s) => n + s.scheduled, 0),
    arrived: staff.reduce((n, s) => n + s.arrived, 0),
    arrivedSameDay: staff.reduce((n, s) => n + s.arrivedSameDay, 0),
  };
}
