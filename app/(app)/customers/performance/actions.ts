"use server";

import { getTelesalesStaff } from "@/app/(app)/reports/telesales/actions";
import { countGroups, type CheckRow } from "@/lib/booking-check";
import { FOLLOW_UP_STAGES } from "@/lib/customer-options";
import { normalizeError } from "@/lib/errors";
import { te } from "@/lib/errors/translate";
import { supaRange } from "@/lib/marketing";
import { rangeError } from "@/lib/reports";
import { soldAppointmentIds } from "@/lib/sold-appointments";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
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

type Db = Awaited<ReturnType<typeof createClient>>;

async function loadReport(db: Db, from: string, to: string, staffId: string | null): Promise<PersonalReport> {
  const range = supaRange(from, to);
  const [appointments, sold] = await Promise.all([
    fetchAll<PersonalAppointment>((a, b) => {
      const q = db.from("clinic_appointments")
        .select("id, created_at, scheduled_at, visit_status, booking_confirm, customer:customers!inner(created_at, deposit_amount, source)")
        .is("deleted_at", null).is("customer.deleted_at", null).is("sheet_ref", null)
        .gte("created_at", range.start).lt("created_at", range.end);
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
