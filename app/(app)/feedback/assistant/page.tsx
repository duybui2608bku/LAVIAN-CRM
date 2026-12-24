import type { StaffRef } from "@/components/common/user-avatar";
import { AssistantLogView, type AssistantLog } from "@/components/feedback/assistant-log-view";
import { openPage } from "@/lib/auth";
import { addDays, rangeParam } from "@/lib/date-presets";
import { vnDay } from "@/lib/reports";
import { fetchAll, must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

// Câu hỏi trợ lý (openspec `crm-assistant`): chỉ quản trị viên (menu + RLS). ?from=&to= lọc ngày hỏi, mặc định cả tháng này.
export default async function AssistantLogPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const [, params, db] = await Promise.all([openPage("/feedback/assistant"), searchParams, createClient()]);
  const range = rangeParam(params, vnDay(new Date().toISOString()));
  const [rows, staff] = await Promise.all([
    fetchAll<AssistantLog>((from, to) => db.from("assistant_messages").select("id,user_id,question,status,answer,created_at")
      // Ranh giới ngày theo giờ +07 (server chạy UTC).
      .gte("created_at", `${range.from}T00:00:00+07:00`)
      .lt("created_at", `${addDays(range.to, 1)}T00:00:00+07:00`)
      .order("created_at", { ascending: false }).order("id").range(from, to)),
    db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name"),
  ]);
  return <AssistantLogView rows={rows} staff={must(staff) as StaffRef[]} range={range} />;
}
