import { redirect } from "next/navigation";

import type { StaffRef } from "@/components/common/user-avatar";
import { VouchersView, type VoucherLogRow } from "@/components/vouchers/vouchers-view";
import { getCurrentProfile } from "@/lib/auth";
import { addDays, rangeParam } from "@/lib/date-presets";
import { vnDay } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";

// Log voucher (openspec `voucher-sales-log-leadform-auth`) — chỉ admin (proxy chặn + RLS bảng vouchers).
// Voucher tạo HOẶC dùng trong khoảng ?from=&to= (mặc định cả tháng này, giờ +07).
export default async function VouchersPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const [profile, params] = await Promise.all([getCurrentProfile(), searchParams]);
  if (profile?.role !== "admin") redirect("/");
  const range = rangeParam(params, vnDay(new Date().toISOString()));
  const from = `${range.from}T00:00:00+07:00`;
  const to = `${addDays(range.to, 1)}T00:00:00+07:00`;

  const db = await createClient();
  const [log, staff] = await Promise.all([
    db.from("voucher_log").select("*")
      .or(`and(created_at.gte.${from},created_at.lt.${to}),and(used_at.gte.${from},used_at.lt.${to})`)
      .order("created_at", { ascending: false }),
    db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name"),
  ]);
  if (log.error) throw new Error(log.error.message);
  if (staff.error) throw new Error(staff.error.message);

  return <VouchersView range={range} rows={(log.data ?? []) as VoucherLogRow[]} staff={(staff.data ?? []) as StaffRef[]} />;
}
