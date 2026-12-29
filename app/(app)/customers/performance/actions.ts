"use server";

import { FOLLOW_UP_STAGES } from "@/lib/customer-options";
import { addDays } from "@/lib/date-presets";
import { normalizeError } from "@/lib/errors";
import { te } from "@/lib/errors/translate";
import { vnDay } from "@/lib/kpi";
import { supaRange } from "@/lib/marketing";
import { previousRange, rangeError } from "@/lib/reports";
import { soldAppointmentIds } from "@/lib/sold-appointments";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { buildPersonalReport, type PersonalAppointment, type PersonalReport, type Todo } from "@/lib/telesales-personal";
import { personalStaffId } from "@/lib/telesales-personal-server";

const MAX_DAYS = 366;

/** Số liệu của 1 Telesales (null = cả đội) theo khoảng ngày VN `YYYY-MM-DD`. Telesales gửi id nào cũng chỉ nhận số của mình. */
export async function getPersonalReport(from: string, to: string, staff: string | null): Promise<{ data: PersonalReport | null; error?: string }> {
  const staffId = await personalStaffId(staff);
  const badRange = rangeError(from, to, MAX_DAYS);
  if (badRange) return { data: null, error: await te(...badRange) };

  const db = await createClient();
  const prev = previousRange(from, to);
  const range = supaRange(prev.from, to);
  const inRange = (column: string) => `and(${column}.gte.${range.start},${column}.lt.${range.end})`;
  try {
    const [appointments, sold] = await Promise.all([
      fetchAll<PersonalAppointment>((a, b) => {
        const q = db.from("clinic_appointments")
          .select("id, created_at, scheduled_at, visit_status, customer:customers!inner(deposit_amount)")
          .is("deleted_at", null).is("customer.deleted_at", null).is("sheet_ref", null)
          .or(`${inRange("created_at")},${inRange("scheduled_at")}`);
        return (staffId ? q.eq("staff_id", staffId) : q).order("id").range(a, b)
          .overrideTypes<PersonalAppointment[], { merge: false }>();
      }),
      soldAppointmentIds(),
    ]);
    return { data: buildPersonalReport({ from, to, prev, now: Date.now(), appointments, sold }) };
  } catch (error) {
    return { data: null, error: normalizeError(error).message };
  }
}

type VisitRow = { id: string; scheduled_at: string; booking_confirm: string; staff_id: string | null; customer: Todo["customer"] };
type FollowUpRow = Todo["customer"] & { follow_up_at: string; staff_id: string | null };

/** Việc cần làm lúc này, không theo khoảng ngày: quá giờ hẹn, chưa xác nhận tới hết ngày mai, quá hạn liên hệ lại. Hạn sớm nhất trước. */
export async function getPersonalTodos(staff: string | null): Promise<{ data: Todo[] | null; error?: string }> {
  const staffId = await personalStaffId(staff);
  const db = await createClient();
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const tomorrow = addDays(vnDay(nowIso), 1);
  try {
    const [visits, followUps] = await Promise.all([
      fetchAll<VisitRow>((a, b) => {
        const q = db.from("clinic_appointments")
          .select("id, scheduled_at, booking_confirm, staff_id, customer:customers!inner(id, full_name, phone)")
          .is("deleted_at", null).is("customer.deleted_at", null).is("sheet_ref", null)
          .eq("visit_status", "waiting").lt("scheduled_at", supaRange(tomorrow, tomorrow).end);
        return (staffId ? q.eq("staff_id", staffId) : q).order("id").range(a, b).overrideTypes<VisitRow[], { merge: false }>();
      }),
      fetchAll<FollowUpRow>((a, b) => {
        const q = db.from("customers").select("id, full_name, phone, follow_up_at, staff_id")
          .is("deleted_at", null).is("sheet_ref", null).in("stage", FOLLOW_UP_STAGES).lt("follow_up_at", nowIso);
        return (staffId ? q.eq("staff_id", staffId) : q).order("id").range(a, b).overrideTypes<FollowUpRow[], { merge: false }>();
      }),
    ]);
    const todos: Todo[] = [
      ...visits.flatMap(({ id, scheduled_at, booking_confirm, staff_id, customer }): Todo[] => {
        const overdue = Date.parse(scheduled_at) < now;
        if (!overdue && booking_confirm === "confirmed") return [];
        return [{ id, kind: overdue ? "overdue" : "unconfirmed", at: scheduled_at, staff_id, customer }];
      }),
      ...followUps.map(({ follow_up_at, staff_id, ...customer }): Todo => ({ id: customer.id, kind: "followUp", at: follow_up_at, staff_id, customer })),
    ];
    return { data: todos.sort((x, y) => Date.parse(x.at) - Date.parse(y.at)) };
  } catch (error) {
    return { data: null, error: normalizeError(error).message };
  }
}
