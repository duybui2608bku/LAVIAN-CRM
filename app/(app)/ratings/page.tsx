import type { StaffRef } from "@/components/common/user-avatar";
import { RatingsView } from "@/components/ratings/ratings-view";
import { openPage } from "@/lib/auth";
import { addDays, rangeParam } from "@/lib/date-presets";
import type { Rating } from "@/lib/ratings";
import { vnDay } from "@/lib/reports";
import { fetchAll, must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

// Đánh giá của khách (openspec `customer-ratings`): chỉ quản trị viên (menu + RLS). ?from=&to= lọc ngày gửi, mặc định cả tháng này.
export default async function RatingsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const [, params, db] = await Promise.all([openPage("/ratings"), searchParams, createClient()]);
  const range = rangeParam(params, vnDay(new Date().toISOString()));
  const [rows, staff] = await Promise.all([
    fetchAll<Rating>((from, to) => db.from("ratings")
      .select("id,created_at,sales_id,sales_stars,sales_comment,master_id,master_stars,master_comment,place_stars,place_comment,locale,device")
      // Ranh giới ngày theo giờ +07 (server chạy UTC).
      .gte("created_at", `${range.from}T00:00:00+07:00`)
      .lt("created_at", `${addDays(range.to, 1)}T00:00:00+07:00`)
      .order("created_at", { ascending: false }).order("id").range(from, to)),
    db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name"),
  ]);
  return <RatingsView rows={rows} staff={must(staff) as StaffRef[]} range={range} />;
}
