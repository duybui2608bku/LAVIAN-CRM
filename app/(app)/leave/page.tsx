import { MyLeaveView } from "@/components/leave/my-leave-view";
import { getCurrentProfile } from "@/lib/auth";
import { rangeParam } from "@/lib/date-presets";
import { vnDay } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";
import { LEAVE_FIELDS, type LeaveRequest } from "@/types/leave";
import { te } from "@/lib/errors/translate";

// Đơn nghỉ phép của tôi (openspec `staff-leave-requests`): mọi user đăng nhập (không thuộc cây phân quyền).
// ?from=&to= lọc đơn có ngày nghỉ trong khoảng (mặc định cả tháng này); tóm tắt năm nay lấy riêng.
export default async function LeavePage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const [profile, params, db] = await Promise.all([getCurrentProfile(), searchParams, createClient()]);
  if (!profile) throw new Error(await te("login"));
  const today = vnDay(new Date().toISOString());
  const range = rangeParam(params, today);
  const year = Number(today.slice(0, 4));

  const [list, approved, pending] = await Promise.all([
    db.from("leave_requests").select(LEAVE_FIELDS).eq("user_id", profile.id)
      .lte("start_date", range.to).gte("end_date", range.from).order("start_date", { ascending: false }),
    db.from("leave_requests").select("start_date,end_date,period").eq("user_id", profile.id)
      .eq("status", "approved").lte("start_date", `${year}-12-31`).gte("end_date", `${year}-01-01`),
    db.from("leave_requests").select("id", { count: "exact", head: true }).eq("user_id", profile.id).eq("status", "pending"),
  ]);
  if (list.error) throw new Error(list.error.message);
  if (approved.error) throw new Error(approved.error.message);
  if (pending.error) throw new Error(pending.error.message);

  return <MyLeaveView rows={(list.data ?? []) as LeaveRequest[]} range={range} year={year}
    approved={approved.data ?? []} pendingCount={pending.count ?? 0} />;
}
