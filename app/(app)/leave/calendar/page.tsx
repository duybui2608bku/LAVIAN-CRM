import type { StaffRef } from "@/components/common/user-avatar";
import { LeaveCalendar } from "@/components/leave/leave-calendar";
import { getCurrentProfile } from "@/lib/auth";
import { canReviewLeave, shiftDay } from "@/lib/leave";
import { vnDay } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";
import { LEAVE_FIELDS, type LeaveRequest } from "@/types/leave";
import { te } from "@/lib/errors/translate";

// Lịch nghỉ của nhân viên (mọi user). Đơn đã duyệt của mọi người + đơn chờ duyệt (RLS: admin thấy hết, nhân viên chỉ
// thấy đơn chờ của mình). Nạp 12 tháng trước → tương lai một lần (dữ liệu nhỏ), chuyển tháng ở client.
export default async function LeaveCalendarPage() {
  const [profile, db] = await Promise.all([getCurrentProfile(), createClient()]);
  if (!profile) throw new Error(await te("login"));
  const today = vnDay(new Date().toISOString());

  const [list, staff] = await Promise.all([
    db.from("leave_requests").select(LEAVE_FIELDS).in("status", ["approved", "pending"])
      .gte("end_date", shiftDay(today, -365)).order("start_date"),
    db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name"),
  ]);
  if (list.error) throw new Error(list.error.message);
  if (staff.error) throw new Error(staff.error.message);

  return <LeaveCalendar rows={(list.data ?? []) as LeaveRequest[]} staff={(staff.data ?? []) as StaffRef[]}
    today={today} me={{ id: profile.id, reviewer: canReviewLeave(profile) }} />;
}
