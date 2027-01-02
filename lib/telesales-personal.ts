/**
 * Hiệu suất cá nhân của Telesales (/customers/performance, openspec `telesales-personal-report`) — hàm thuần, có test.
 * Ngày là `YYYY-MM-DD` theo UTC+7. Lịch đã lọc theo người ở server.
 *  - Booking, Booking có cọc = lịch TẠO trong kỳ (cọc: khách có tiền cọc > 0).
 *  - Booking mới = khách cũng được tạo trong kỳ, như bảng nhân viên ở lib/telesales-report.ts.
 *  - Lịch hẹn = mọi lịch có NGÀY HẸN trong kỳ, kể cả Booking từ kỳ trước (chủ dự án chốt 02/01/2027), xếp vào ngày hẹn. Mỗi lịch đúng 1 kết quả (`OUTCOMES`).
 *  - Lịch hẹn trong ngày, Khách đến trong ngày = trong số đó, lịch TẠO đúng ngày hẹn.
 *  - Tỉ lệ đến = Khách đến / Lịch hẹn, gồm cả lịch chưa tới giờ (theo bản demo của chủ dự án).
 *  - Khách mua = khách đến mà lịch có thẻ (`soldAppointmentIds`).
 */
import { addDays } from "./date-presets.ts";
import { hasDeposit, isArrived, vnDay } from "./kpi.ts";
import { BOOKING_SOURCES, sourceOf, type BookingSource } from "./telesales-report.ts";

export type PersonalAppointment = {
  id: string;
  created_at: string;
  scheduled_at: string;
  visit_status: string;
  booking_confirm: string;
  customer: { created_at: string; deposit_amount: number | null; source: string | null };
};

/** Kết quả của 1 lịch: overdue = quá giờ hẹn mà còn Chưa đến, upcoming = chưa tới giờ. */
export const OUTCOMES = ["arrived", "rescheduled", "cancelled", "overdue", "upcoming"] as const;
export type Outcome = (typeof OUTCOMES)[number];

export type PersonalStats = Record<Outcome, number> & {
  bookings: number;
  /** Trong số Booking: khách cũng được tạo trong kỳ. */
  newBookings: number;
  deposits: number;
  scheduled: number;
  /** Trong số lịch hẹn: đã xác nhận, hoặc khách đã đến. */
  confirmed: number;
  /** Trong số lịch hẹn: lịch tạo đúng ngày hẹn. */
  scheduledSameDay: number;
  /** Trong số khách đến: lịch tạo đúng ngày hẹn. */
  sameDay: number;
  bought: number;
};
export type PersonalDay = PersonalStats & { date: string };
export type PersonalReport = { cur: PersonalStats; days: PersonalDay[]; sources: Record<BookingSource, PersonalStats> };

const empty = (): PersonalStats => ({
  bookings: 0, newBookings: 0, deposits: 0, scheduled: 0, scheduledSameDay: 0, confirmed: 0, arrived: 0, rescheduled: 0, cancelled: 0, overdue: 0, upcoming: 0, sameDay: 0, bought: 0,
});

export function outcomeOf(a: Pick<PersonalAppointment, "scheduled_at" | "visit_status">, now: number): Outcome {
  if (isArrived(a.visit_status)) return "arrived";
  if (a.visit_status === "rescheduled" || a.visit_status === "cancelled") return a.visit_status;
  return Date.parse(a.scheduled_at) < now ? "overdue" : "upcoming";
}

const sum = (days: readonly PersonalDay[]): PersonalStats => {
  const out = empty();
  for (const d of days) for (const k of Object.keys(out) as (keyof PersonalStats)[]) out[k] += d[k];
  return out;
};

export function buildPersonalReport({ from, to, now, appointments, sold }: {
  from: string;
  to: string;
  now: number;
  /** Lịch tạo hoặc hẹn trong [from, to]. */
  appointments: readonly PersonalAppointment[];
  sold: ReadonlySet<string>;
}): PersonalReport {
  const byDay = new Map<string, PersonalDay>();
  for (let d = from; d <= to; d = addDays(d, 1)) byDay.set(d, { date: d, ...empty() });
  const sources = Object.fromEntries(BOOKING_SOURCES.map((s) => [s, empty()])) as Record<BookingSource, PersonalStats>;

  // Lịch trùng id (có lịch mới chen vào giữa 2 lô đang đọc) chỉ đếm 1 lần.
  for (const a of new Map(appointments.map((x) => [x.id, x])).values()) {
    const created = vnDay(a.created_at);
    const visit = vnDay(a.scheduled_at);
    const source = sources[sourceOf(a.customer.source)];
    const booked = byDay.get(created);
    if (booked) {
      const isNew = byDay.has(vnDay(a.customer.created_at));
      for (const s of [booked, source]) {
        s.bookings++;
        if (isNew) s.newBookings++;
        if (hasDeposit(a.customer.deposit_amount)) s.deposits++;
      }
    }
    const day = byDay.get(visit);
    if (!day) continue;
    const outcome = outcomeOf(a, now);
    const arrived = outcome === "arrived";
    for (const s of [day, source]) {
      s.scheduled++;
      if (created === visit) s.scheduledSameDay++;
      s[outcome]++;
      if (arrived || a.booking_confirm === "confirmed") s.confirmed++;
      if (arrived && created === visit) s.sameDay++;
      if (arrived && sold.has(a.id)) s.bought++;
    }
  }

  const days = [...byDay.values()];
  return { cur: sum(days), days, sources };
}
