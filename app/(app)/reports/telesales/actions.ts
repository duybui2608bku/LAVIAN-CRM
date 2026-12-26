"use server";

import { requirePermission } from "@/lib/auth";
import { normalizeError } from "@/lib/errors";
import { fetchFbAdsDaily, supaRange } from "@/lib/marketing";
import { bySource, previousRange, rangeError, REPORT_SOURCES, type ReportSource } from "@/lib/reports";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { SHEET_ENABLED } from "@/lib/sheet-data";
import { createClient } from "@/lib/supabase/server";
import {
  buildTelesalesReport,
  type TelesalesAppointment,
  type TelesalesReportData,
  type TelesalesStaff,
  type VoucherCard,
} from "@/lib/telesales-report";
import { TELESALES_DEPARTMENTS } from "@/types/user";
import { te } from "@/lib/errors/translate";

const MAX_DAYS = 366;
type Profile = TelesalesStaff & { smax_user_id: string | null; department: string | null; status: string };
const APPT_COLUMNS =
  "id, created_at, scheduled_at, booking_confirm, visit_status, staff_id, customer:customers!inner(created_at, source)";

export interface TelesalesReport {
  data: TelesalesReportData | null;
  /** Kỳ của số liệu này: bảng nhân viên dùng để tải Data đúng kỳ. */
  period: { from: string; to: string };
  previous: { from: string; to: string };
  /** Lỗi từng nguồn — nguồn lỗi hiện "—", các phần khác vẫn chạy. */
  errors: { fb?: string };
  /** Nguồn "CRM": số lịch sheet cũ tạo trong kỳ không tính (0 = không có). */
  hidden: number;
  error?: string;
}

/** Báo cáo Leader Telesales theo khoảng ngày VN `YYYY-MM-DD` (kèm kỳ liền trước để so sánh). */
export async function getTelesalesReport(from: string, to: string, source: ReportSource = "all"): Promise<TelesalesReport> {
  return loadTelesales(from, to, source, false);
}

/** Bảng nhân viên trên /reports chỉ cần kỳ hiện tại, không tải lại quảng cáo Facebook. */
export async function getTelesalesStaff(from: string, to: string, source: ReportSource) {
  const report = await loadTelesales(from, to, source, true);
  return { staff: report.data?.staff ?? [], period: report.period, error: report.error };
}

async function loadTelesales(from: string, to: string, source: ReportSource, staffOnly: boolean): Promise<TelesalesReport> {
  const me = await requirePermission("telesales.view");
  if (!REPORT_SOURCES.includes(source)) source = "all";
  const badRange = rangeError(from, to, MAX_DAYS);
  const error = badRange ? await te(...badRange) : null;
  const previous = error ? { from, to } : previousRange(from, to);
  const out: TelesalesReport = { data: null, period: { from, to }, previous, errors: {}, hidden: 0 };
  if (error) return { ...out, error };

  const supabase = await createClient();
  const range = supaRange(staffOnly ? from : previous.from, to);
  const current = supaRange(from, to);
  // Lịch tạo trong 2 kỳ (booking) hoặc hẹn trong 2 kỳ (khách đến) — 1 truy vấn, phần lớn lịch thuộc cả hai;
  // khách đã xoá thì bỏ (giống /appointments).
  const inRange = (column: string) => `and(${column}.gte.${range.start},${column}.lt.${range.end})`;
  const appts = () =>
    fetchAll<TelesalesAppointment>((a, b) => {
      const q = supabase
        .from("clinic_appointments")
        .select(APPT_COLUMNS)
        .is("deleted_at", null)
        .is("customer.deleted_at", null);
      return bySource(q, source)
        .or(`${inRange("created_at")},${inRange("scheduled_at")}`)
        .order("id")
        .range(a, b)
        .overrideTypes<TelesalesAppointment[], { merge: false }>();
    });

  // RLS trả rỗng khi thiếu quyền thẻ → null để bảng ẩn cột, không hiện 0 sai.
  const canSeeCards = me.permissions.includes("cards.view") || me.permissions.includes("reports.view");
  const voucherCards = () =>
    fetchAll<VoucherCard>((a, b) =>
      bySource(supabase
        .from("treatment_cards")
        .select("created_at, voucher_amount, appointment:clinic_appointments(staff_id)")
        .is("cancelled_at", null)
        .gt("voucher_amount", 0)
        .gte("created_at", current.start)
        .lt("created_at", current.end), source)
        .order("id")
        .range(a, b)
        .overrideTypes<VoucherCard[], { merge: false }>());

  const [appointments, profiles, hidden, fb, vouchers] = await Promise.allSettled([
    appts(),
    supabase
      .from("profiles")
      .select("id, user_name, avatar_url, smax_user_id, department, status")
      .order("user_name")
      .then(({ data, error }) => {
        if (error) throw new Error(error.message);
        return (data ?? []) as Profile[];
      }),
    staffOnly || !SHEET_ENABLED || source !== "crm" ? 0 : supabase.from("clinic_appointments")
      .select("id, customer:customers!inner(id)", { count: "exact", head: true })
      .is("deleted_at", null).is("customer.deleted_at", null).not("sheet_ref", "is", null)
      .gte("created_at", current.start).lt("created_at", current.end)
      .then(({ count, error }) => { if (error) throw new Error(error.message); return count ?? 0; }),
    staffOnly ? null : fetchFbAdsDaily(previous.from, to),
    canSeeCards ? voucherCards() : null,
  ]);

  const dbError = [appointments, profiles, hidden, vouchers].find((r) => r.status === "rejected");
  if (dbError) return { ...out, error: normalizeError(dbError.reason).message };
  if (hidden.status === "fulfilled") out.hidden = hidden.value;
  if (fb.status === "rejected") out.errors.fb = normalizeError(fb.reason).message;

  // Danh sách bảng: Telesales đang hoạt động + bất kỳ ai đã ghép ID SMAX.
  const staff = (profiles as PromiseFulfilledResult<Profile[]>).value
    .filter((p) => p.smax_user_id || (p.status === "active" && TELESALES_DEPARTMENTS.includes(p.department ?? "")))
    .map(({ id, user_name, avatar_url }) => ({ id, user_name, avatar_url }));

  out.data = buildTelesalesReport({
    from,
    to,
    prev: previous,
    appointments: (appointments as PromiseFulfilledResult<TelesalesAppointment[]>).value,
    fb: fb.status === "fulfilled" && fb.value ? new Map([...fb.value.days].map(([d, v]) => [d, v.messages])) : null,
    staff,
    vouchers: (vouchers as PromiseFulfilledResult<VoucherCard[] | null>).value,
  });
  return out;
}
