/**
 * Hiệu suất cá nhân của Telesales (/customers/performance, openspec `telesales-personal-report`) — hàm thuần, có test.
 * Ngày là `YYYY-MM-DD` theo UTC+7. Lịch đã lọc theo người ở server.
 *  - Booking, Booking có cọc = lịch TẠO trong kỳ (cọc: khách có tiền cọc > 0).
 *  - Lịch hẹn = lịch có NGÀY HẸN trong kỳ, mỗi lịch đúng 1 kết quả (`OUTCOMES`).
 *  - Tỉ lệ đến = Khách đến / lịch đã có kết quả (bỏ lịch chưa tới giờ).
 *  - Khách mua = khách đến mà lịch có thẻ (`soldAppointmentIds`).
 */
import { addDays } from "./date-presets.ts";
import { hasDeposit, isArrived, vnDay } from "./kpi.ts";

export type PersonalAppointment = {
  id: string;
  created_at: string;
  scheduled_at: string;
  visit_status: string;
  customer: { deposit_amount: number | null };
};

/** Kết quả của 1 lịch: overdue = quá giờ hẹn mà còn Chưa đến, upcoming = chưa tới giờ. */
export const OUTCOMES = ["arrived", "rescheduled", "cancelled", "overdue", "upcoming"] as const;
export type Outcome = (typeof OUTCOMES)[number];

export type PersonalStats = Record<Outcome, number> & {
  bookings: number;
  deposits: number;
  scheduled: number;
  /** Trong số khách đến: lịch tạo đúng ngày hẹn. */
  sameDay: number;
  bought: number;
};
export type PersonalDay = PersonalStats & { date: string };
export type PersonalReport = { cur: PersonalStats; prev: PersonalStats; days: PersonalDay[] };

const empty = (): PersonalStats => ({
  bookings: 0, deposits: 0, scheduled: 0, arrived: 0, rescheduled: 0, cancelled: 0, overdue: 0, upcoming: 0, sameDay: 0, bought: 0,
});

export function outcomeOf(a: Pick<PersonalAppointment, "scheduled_at" | "visit_status">, now: number): Outcome {
  if (isArrived(a.visit_status)) return "arrived";
  if (a.visit_status === "rescheduled" || a.visit_status === "cancelled") return a.visit_status;
  return Date.parse(a.scheduled_at) < now ? "overdue" : "upcoming";
}

/** Lịch đã có kết quả = mẫu số của Tỉ lệ đến. */
export const settled = (s: PersonalStats) => s.scheduled - s.upcoming;

const sum = (days: readonly PersonalDay[]): PersonalStats => {
  const out = empty();
  for (const d of days) for (const k of Object.keys(out) as (keyof PersonalStats)[]) out[k] += d[k];
  return out;
};

export function buildPersonalReport({ from, to, prev, now, appointments, sold }: {
  from: string;
  to: string;
  prev: { from: string; to: string };
  now: number;
  /** Lịch tạo hoặc hẹn trong [prev.from, to]. */
  appointments: readonly PersonalAppointment[];
  sold: ReadonlySet<string>;
}): PersonalReport {
  const byDay = new Map<string, PersonalDay>();
  for (let d = prev.from; d <= to; d = addDays(d, 1)) byDay.set(d, { date: d, ...empty() });

  // Lịch trùng id (có lịch mới chen vào giữa 2 lô đang đọc) chỉ đếm 1 lần.
  for (const a of new Map(appointments.map((x) => [x.id, x])).values()) {
    const created = vnDay(a.created_at);
    const visit = vnDay(a.scheduled_at);
    const booked = byDay.get(created);
    if (booked) {
      booked.bookings++;
      if (hasDeposit(a.customer.deposit_amount)) booked.deposits++;
    }
    const day = byDay.get(visit);
    if (!day) continue;
    const outcome = outcomeOf(a, now);
    day.scheduled++;
    day[outcome]++;
    if (outcome !== "arrived") continue;
    if (created === visit) day.sameDay++;
    if (sold.has(a.id)) day.bought++;
  }

  const all = [...byDay.values()];
  const days = all.filter((d) => d.date >= from);
  return { cur: sum(days), prev: sum(all.filter((d) => d.date <= prev.to)), days };
}

export const TODO_KINDS = ["overdue", "unconfirmed", "followUp"] as const;
export type TodoKind = (typeof TODO_KINDS)[number];
/** `at` = giờ hẹn, hoặc hạn liên hệ lại (followUp). */
export type Todo = { id: string; kind: TodoKind; at: string; staff_id: string | null; customer: { id: string; full_name: string; phone: string | null } };
