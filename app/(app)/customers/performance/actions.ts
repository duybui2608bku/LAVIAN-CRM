"use server";

import { z } from "zod";

import { getTelesalesStaff } from "@/app/(app)/reports/telesales/actions";
import { requireAdmin } from "@/lib/auth";
import { countGroups, type CheckRow } from "@/lib/booking-check";
import { vnToday } from "@/lib/cards";
import { FOLLOW_UP_STAGES } from "@/lib/customer-options";
import { normalizeError } from "@/lib/errors";
import { te } from "@/lib/errors/translate";
import { supaRange } from "@/lib/marketing";
import { monthEnd } from "@/lib/report-kpi";
import { rangeError } from "@/lib/reports";
import { soldAppointmentIds } from "@/lib/sold-appointments";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { countKpi, isKpiMetric, KPI_METRICS, type KpiAppointment, type KpiMetric, type KpiTargetRow } from "@/lib/telesales-kpi";
import { buildPersonalReport, type PersonalAppointment, type PersonalReport } from "@/lib/telesales-personal";
import { personalStaffId } from "@/lib/telesales-personal-server";

const MAX_DAYS = 366;

/** Booking tạo trong kỳ: `checked` = đã kiểm tra (AI, Trưởng nhóm, hoặc khách đã đến), `fake` = trong số đó bị coi là ảo. */
export type FakeBookings = { fake: number; checked: number };
/** `late` = khách có hạn liên hệ lại trong kỳ, đã qua hạn mà chưa xử lý. */
export type PersonalData = {
  report: PersonalReport | null; late: number | null; fakes: FakeBookings | null;
  /** Bảng nhân viên của cả đội, chỉ có khi gọi với `withTeam`. */
  team?: Awaited<ReturnType<typeof getTelesalesStaff>>;
  error?: string;
};

/**
 * Số liệu của 1 Telesales (null = cả đội), kỳ theo ngày VN `YYYY-MM-DD`. Telesales gửi id nào cũng chỉ nhận số của mình.
 * `withTeam`: kèm bảng nhân viên, cần quyền `telesales.view` (getTelesalesStaff tự kiểm).
 * Gộp 1 lượt gọi: trình duyệt chạy server action lần lượt, tách đôi thì lượt sau phải chờ lượt trước.
 */
export async function getPersonalData(from: string, to: string, staff: string | null, withTeam = false): Promise<PersonalData> {
  const staffId = await personalStaffId(staff);
  const badRange = rangeError(from, to, MAX_DAYS);
  if (badRange) return { report: null, late: null, fakes: null, error: await te(...badRange) };
  try {
    const db = await createClient();
    const [report, late, fakes, team] = await Promise.all([loadReport(db, from, to, staffId), countLate(db, from, to, staffId), loadFakes(from, to, staffId),
      withTeam ? getTelesalesStaff(from, to, "crm") : undefined]);
    return { report, late, fakes, team };
  } catch (error) {
    return { report: null, late: null, fakes: null, error: normalizeError(error).message };
  }
}

/** Số từng ngày cho bảng Chi tiết từng ngày khi xem kỳ khác kỳ của trang. Cùng khoá quyền với `getPersonalData`. */
export async function getPersonalDays(from: string, to: string, staff: string | null): Promise<Pick<PersonalData, "report" | "error">> {
  const staffId = await personalStaffId(staff);
  const badRange = rangeError(from, to, MAX_DAYS);
  if (badRange) return { report: null, error: await te(...badRange) };
  try {
    return { report: await loadReport(await createClient(), from, to, staffId) };
  } catch (error) {
    return { report: null, error: normalizeError(error).message };
  }
}

type Tally = { total: number; byStaff: Record<string, number> };
function tally(rows: readonly { staff_id: string | null }[]): Tally {
  const byStaff: Record<string, number> = {};
  for (const { staff_id } of rows) if (staff_id) byStaff[staff_id] = (byStaff[staff_id] ?? 0) + 1;
  return { total: rows.length, byStaff };
}

/** `month` = ngày 1. Số đếm tới hết tháng (gồm lịch hẹn sắp tới); `to` = ngày cuối đã qua, dùng để hỏi SMAX. */
export type KpiData = {
  month: string; to: string;
  counts: ReturnType<typeof countKpi> | null;
  /** Việc cần làm ngoài các lịch của tháng: lịch sắp tới chưa xác nhận (mọi ngày), khách có hạn liên hệ trong tháng đã quá hạn. */
  todos: { confirm: Tally; followUp: Tally } | null;
  /** null = chưa đọc được (vd. chưa chạy migration `telesales_kpis`). */
  targets: KpiTargetRow[] | null;
  error?: string;
};

/** Tab KPI: số của tháng cho cả đội và từng người. Telesales chỉ nhận số và mục tiêu của mình (RLS khoá mục tiêu). */
export async function getTelesalesKpi(month: string): Promise<KpiData> {
  const staffId = await personalStaffId(null);
  const bad = rangeError(month, month) ?? (month.endsWith("-01") ? null : (["badRange"] as [string]));
  const today = vnToday();
  if (bad) return { month, to: month, counts: null, todos: null, targets: null, error: await te(...bad) };
  const end = monthEnd(month);
  const out: KpiData = { month, to: end < today ? end : today, counts: null, todos: null, targets: null };
  const now = new Date();
  const range = supaRange(month, end);
  const inMonth = (column: string) => `and(${column}.gte.${range.start},${column}.lt.${range.end})`;
  const db = await createClient();
  const [appointments, confirm, followUp, targets] = await Promise.allSettled([
    fetchAll<KpiAppointment>((a, b) => {
      const q = db.from("clinic_appointments")
        .select("id, created_at, scheduled_at, visit_status, booking_confirm, staff_id, customer:customers!inner(id)")
        .is("deleted_at", null).is("customer.deleted_at", null).is("sheet_ref", null)
        .or(`${inMonth("created_at")},${inMonth("scheduled_at")}`);
      return (staffId ? q.eq("staff_id", staffId) : q).order("id").range(a, b);
    }),
    // Khớp `todoOf` === "confirm".
    fetchAll<{ staff_id: string | null }>((a, b) => {
      const q = db.from("clinic_appointments").select("staff_id, customer:customers!inner(id)")
        .is("deleted_at", null).is("customer.deleted_at", null).is("sheet_ref", null)
        .eq("visit_status", "waiting").neq("booking_confirm", "confirmed").gte("scheduled_at", now.toISOString());
      return (staffId ? q.eq("staff_id", staffId) : q).order("id").range(a, b);
    }),
    fetchAll<{ staff_id: string | null }>((a, b) => {
      const q = db.from("customers").select("staff_id")
        .is("deleted_at", null).is("sheet_ref", null).in("stage", FOLLOW_UP_STAGES)
        .gte("follow_up_at", range.start).lt("follow_up_at", range.end).lt("follow_up_at", now.toISOString());
      return (staffId ? q.eq("staff_id", staffId) : q).order("id").range(a, b);
    }),
    fetchAll<KpiTargetRow>((a, b) => db.from("telesales_kpis").select("month, staff_id, metric, target")
      .lte("month", month).order("month").order("staff_id").order("metric").range(a, b)),
  ]);
  if (appointments.status === "fulfilled") out.counts = countKpi(appointments.value, month, end, now.getTime());
  if (confirm.status === "fulfilled" && followUp.status === "fulfilled") out.todos = { confirm: tally(confirm.value), followUp: tally(followUp.value) };
  if (targets.status === "fulfilled") out.targets = targets.value;
  const failed = [appointments, confirm, followUp, targets].find((r) => r.status === "rejected");
  if (failed) out.error = normalizeError(failed.reason).message;
  return out;
}

const kpiSchema = z.object({
  month: z.iso.date().refine((d) => d.endsWith("-01")),
  staff_id: z.uuid().nullable(),
  targets: z.array(z.object({ metric: z.string().refine(isKpiMetric), target: z.number().positive().max(1e6).nullable() })).min(1).max(KPI_METRICS.length),
});

/** Đặt KPI 1 tháng cho cả đội (`staff` null) hoặc 1 người: chỉ gửi chỉ số vừa đổi. `target` null = thôi đặt từ tháng đó. */
export async function saveTelesalesKpis(month: string, staff: string | null, targets: { metric: KpiMetric; target: number | null }[]): Promise<{ error?: string }> {
  try {
    await requireAdmin();
    const input = kpiSchema.parse({ month, staff_id: staff, targets });
    const updated_at = new Date().toISOString();
    const { error } = await (await createClient()).from("telesales_kpis")
      .upsert(input.targets.map((k) => ({ ...k, month: input.month, staff_id: input.staff_id, updated_at })), { onConflict: "month,staff_id,metric" });
    if (error) throw error;
    return {};
  } catch (e) {
    return { error: normalizeError(e).message };
  }
}

type Db = Awaited<ReturnType<typeof createClient>>;

async function loadReport(db: Db, from: string, to: string, staffId: string | null): Promise<PersonalReport> {
  const range = supaRange(from, to);
  const inRange = (column: string) => `and(${column}.gte.${range.start},${column}.lt.${range.end})`;
  const [appointments, sold] = await Promise.all([
    fetchAll<PersonalAppointment>((a, b) => {
      const q = db.from("clinic_appointments")
        .select("id, created_at, scheduled_at, visit_status, booking_confirm, customer:customers!inner(created_at, deposit_amount, source)")
        .is("deleted_at", null).is("customer.deleted_at", null).is("sheet_ref", null)
        .or(`${inRange("created_at")},${inRange("scheduled_at")}`);
      return (staffId ? q.eq("staff_id", staffId) : q).order("id").range(a, b)
        .overrideTypes<PersonalAppointment[], { merge: false }>();
    }),
    soldAppointmentIds(),
  ]);
  return buildPersonalReport({ from, to, now: Date.now(), appointments, sold });
}

/** Cùng cách xếp nhóm với trang Kiểm tra booking. Đọc bằng quyền server vì Telesales không được đọc bảng kiểm tra; chỉ trả số đếm. */
async function loadFakes(from: string, to: string, staffId: string | null): Promise<FakeBookings> {
  const range = supaRange(from, to);
  const db = createAdminClient();
  const rows = await fetchAll<Pick<CheckRow, "visit_status" | "scheduled_at" | "check">>((a, b) => {
    const q = db.from("clinic_appointments")
      .select("visit_status, scheduled_at, customer:customers!inner(id), check:booking_checks(verdict, checked_for, review)")
      .is("deleted_at", null).is("customer.deleted_at", null).is("sheet_ref", null)
      .gte("created_at", range.start).lt("created_at", range.end);
    return (staffId ? q.eq("staff_id", staffId) : q).order("id").range(a, b)
      .overrideTypes<Pick<CheckRow, "visit_status" | "scheduled_at" | "check">[], { merge: false }>();
  });
  const c = countGroups(rows);
  return { fake: c.fake, checked: c.total - c.unchecked };
}

async function countLate(db: Db, from: string, to: string, staffId: string | null): Promise<number | null> {
  const range = supaRange(from, to);
  const q = db.from("customers").select("id", { count: "exact", head: true })
    .is("deleted_at", null).is("sheet_ref", null).in("stage", FOLLOW_UP_STAGES)
    .gte("follow_up_at", range.start).lt("follow_up_at", range.end).lt("follow_up_at", new Date().toISOString());
  const { count, error } = await (staffId ? q.eq("staff_id", staffId) : q);
  if (error) throw error;
  return count;
}
