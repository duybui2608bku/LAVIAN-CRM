import { notFound } from "next/navigation";

import type { StaffRef } from "@/components/common/user-avatar";
import { LeaveApprovalsView } from "@/components/leave/leave-approvals-view";
import { getCurrentProfile } from "@/lib/auth";
import { canReviewLeave } from "@/lib/leave";
import { rangeParam } from "@/lib/date-presets";
import { vnDay } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";
import { LEAVE_FIELDS, type LeaveRequest } from "@/types/leave";

// Duyệt đơn nghỉ (admin / Leader Telesales — người khác 404). Đơn chờ duyệt luôn hiện; đơn khác lọc theo ?from=&to=.
export default async function LeaveApprovalsPage({ searchParams }: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const [profile, params, db] = await Promise.all([getCurrentProfile(), searchParams, createClient()]);
  if (!canReviewLeave(profile)) notFound();
  const range = rangeParam(params, vnDay(new Date().toISOString()));

  const [list, staff] = await Promise.all([
    db.from("leave_requests").select(LEAVE_FIELDS)
      .or(`status.eq.pending,and(start_date.lte.${range.to},end_date.gte.${range.from})`)
      .order("start_date", { ascending: true }),
    db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name"),
  ]);
  if (list.error) throw new Error(list.error.message);
  if (staff.error) throw new Error(staff.error.message);

  return <LeaveApprovalsView selfReview={profile?.role === "admin"} rows={(list.data ?? []) as LeaveRequest[]} staff={(staff.data ?? []) as StaffRef[]} range={range} />;
}
