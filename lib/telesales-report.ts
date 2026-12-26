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
 *  - Khách đến / Booking = Khách đến / tổng Booking (chủ dự án chốt 26/12/2026); khác mốc ngày nên có thể hơn 100%.
 *  - Khách đến / Tiềm năng = Khách đến / Data (cột Khách SMAX).
 *  - Data          = khách mới trong kỳ mang tag tên nhân viên trên SMAX (tải riêng: /api/telesales-data).
 *  - Tỉ lệ booking mới = Booking mới / Data. Tỉ lệ booking cũ = (Booking − Booking mới) / Data (chủ dự án chốt 26/12/2026).
 *  - Voucher       = tiền voucher đã giảm trên thẻ chưa huỷ TẠO trong kỳ, tính cho Telesales trên lịch của thẻ (openspec voucher-by-telesales).
 */
import { addDays } from "./date-presets.ts";
import { confirmStatus, isArrived, vnDay } from "./kpi.ts";
import { staffAlias } from "./smax-inbox.ts";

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

/** Thẻ có voucher; `appointment.staff_id` = Telesales của thẻ. */
export type VoucherCard = { created_at: string; voucher_amount: number; appointment: { staff_id: string | null } | null };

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

export type StaffCounts = { bookings: number; newBookings: number; scheduled: number; arrived: number; arrivedSameDay: number };
export type StaffPerf = StaffCounts & {
  /** Số thẻ dùng voucher và tiền đã giảm (Rupiah); `discount` null = người xem không có quyền xem thẻ. */
  vouchers: number;
  discount: number | null;
  id: string;
  name: string;
  avatar_url: string | null;
};
/** `data` null = tên không có tag trên SMAX, hoặc chưa tải được. */
export type StaffRow = StaffPerf & { data: number | null };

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
  staff: readonly TelesalesStaff[];
  /** null = người xem không có quyền xem thẻ. */
  vouchers: readonly VoucherCard[] | null;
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

  const discounts = new Map<string, number[]>();
  for (const c of input.vouchers ?? []) {
    const id = c.appointment?.staff_id;
    if (id && inPeriod(vnDay(c.created_at), from, to)) discounts.set(id, [...(discounts.get(id) ?? []), c.voucher_amount]);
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
      ...counts.get(s.id)!,
      vouchers: discounts.get(s.id)?.length ?? 0,
      discount: input.vouchers && (discounts.get(s.id) ?? []).reduce((n, v) => n + v, 0),
    })),
  };
}

/** Gắn Data (tag tên SMAX → số khách) vào từng nhân viên; `data` null = chưa có số SMAX. */
export const withData = (staff: readonly StaffPerf[], data: Readonly<Record<string, number>> | null): StaffRow[] =>
  staff.map((s) => ({ ...s, data: data?.[staffAlias(s.name) ?? ""] ?? null }));

/** Có số liệu trong kỳ: có đặt lịch, có lịch hẹn (kể cả khách không đến), có Data hoặc có voucher. Không có gì thì bảng ẩn nhân viên đó. */
export const hasActivity = (s: StaffRow) => s.bookings > 0 || s.scheduled > 0 || (s.data ?? 0) > 0 || s.vouchers > 0;

/** Dưới mức này so với người cao nhất thì coi là chênh quá xa. */
const TINY_SHARE = 0.05;
const VOLUMES = [(s: StaffRow) => s.data ?? 0, (s: StaffRow) => s.bookings, (s: StaffRow) => s.scheduled];

/**
 * Người hiện trong bảng: bỏ người mà cả Khách SMAX, Booking và lịch hẹn đều dưới 5% của người cao nhất
 * (1 khách, 1 Booking thành 100%, không so được với người có hàng trăm khách). Dòng Tổng vẫn tính đủ mọi người.
 */
export function comparableStaff(staff: readonly StaffRow[]): StaffRow[] {
  const tops = VOLUMES.map((v) => Math.max(0, ...staff.map(v)));
  return staff.filter((s) => VOLUMES.some((v, i) => v(s) > 0 && v(s) >= tops[i] * TINY_SHARE));
}

/** Hạng theo lượt đặt lịch: 1 + số người có nhiều hơn (bằng nhau thì cùng hạng). */
export const bookingRank = (staff: readonly StaffCounts[], bookings: number) =>
  1 + staff.filter((s) => s.bookings > bookings).length;

/**
 * Tổng bảng nhân viên. Data = tổng các NV có tag SMAX (null nếu không ai có số);
 * `dataBookings` / `dataOldBookings` / `dataArrived` = booking mới / cũ / khách đến của chính các NV đó → tỉ lệ dòng Tổng không bị NV không có tag làm lệch.
 */
export function staffTotals(staff: readonly StaffRow[]) {
  const tagged = staff.filter((s) => s.data != null);
  return {
    data: tagged.length ? tagged.reduce((n, s) => n + s.data!, 0) : null,
    dataBookings: tagged.reduce((n, s) => n + s.newBookings, 0),
    dataOldBookings: tagged.reduce((n, s) => n + s.bookings - s.newBookings, 0),
    dataArrived: tagged.reduce((n, s) => n + s.arrived, 0),
    bookings: staff.reduce((n, s) => n + s.bookings, 0),
    newBookings: staff.reduce((n, s) => n + s.newBookings, 0),
    scheduled: staff.reduce((n, s) => n + s.scheduled, 0),
    arrived: staff.reduce((n, s) => n + s.arrived, 0),
    arrivedSameDay: staff.reduce((n, s) => n + s.arrivedSameDay, 0),
    vouchers: staff.reduce((n, s) => n + s.vouchers, 0),
    discount: staff.reduce((n, s) => n + (s.discount ?? 0), 0),
  };
}
