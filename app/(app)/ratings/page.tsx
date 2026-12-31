import type { StaffRef } from "@/components/common/user-avatar";
import { ExternalReviewsView } from "@/components/ratings/external-reviews-view";
import { RatingsView } from "@/components/ratings/ratings-view";
import { openPage } from "@/lib/auth";
import { addDays, rangeParam } from "@/lib/date-presets";
import type { ExternalReview, ReviewSource } from "@/lib/external-reviews";
import type { Rating } from "@/lib/ratings";
import { vnDay } from "@/lib/reports";
import { fetchAll, must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60; // server action dịch đánh giá chờ AI

type Params = { source?: string; from?: string; to?: string };

// Đánh giá của khách: chỉ quản trị viên (menu + RLS). ?source= chọn nguồn ngoài (openspec `external-reviews`), không có thì
// là đánh giá gửi từ /review (openspec `customer-ratings`). ?from=&to= lọc ngày.
export default async function RatingsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const [, params, db] = await Promise.all([openPage("/ratings"), searchParams, createClient()]);
  const today = vnDay(new Date().toISOString());
  const sources = must(await db.from("review_sources").select("key,name").order("sort").order("key")) as ReviewSource[];
  const source = sources.find((s) => s.key === params.source);

  if (source) {
    const [oldest, pending] = await Promise.all([
      db.from("external_reviews").select("reviewed_on").eq("source", source.key).order("reviewed_on").limit(1),
      db.from("external_reviews").select("id", { count: "exact", head: true }).eq("source", source.key).is("translations", null),
    ]);
    if (pending.error) throw new Error(pending.error.message);
    // Mặc định xem tất cả: đánh giá ngoài thưa, một tháng chỉ vài bài.
    const range = rangeParam({ from: params.from ?? must(oldest)[0]?.reviewed_on ?? today, to: params.to ?? (params.from ? undefined : today) }, today);
    const rows = await fetchAll<ExternalReview>((from, to) => db.from("external_reviews")
      .select("id,author,author_no,author_info,stars,reviewed_on,content,details,reply,translations")
      .eq("source", source.key).gte("reviewed_on", range.from).lte("reviewed_on", range.to)
      .order("reviewed_on", { ascending: false }).order("id").range(from, to));
    return <ExternalReviewsView key={source.key} source={source.key} sources={sources} rows={rows} range={range} pending={pending.count ?? 0} />;
  }

  const range = rangeParam(params, today);
  const [rows, staff] = await Promise.all([
    fetchAll<Rating>((from, to) => db.from("ratings")
      .select("id,created_at,sales_id,sales_stars,sales_comment,master_id,master_stars,master_comment,place_stars,place_comment,locale,device,visit:clinic_appointments(customer:customers(full_name,phone))")
      // Ranh giới ngày theo giờ +07 (server chạy UTC).
      .gte("created_at", `${range.from}T00:00:00+07:00`)
      .lt("created_at", `${addDays(range.to, 1)}T00:00:00+07:00`)
      .order("created_at", { ascending: false }).order("id").range(from, to)
      .overrideTypes<Rating[], { merge: false }>()),
    db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name"),
  ]);
  return <RatingsView rows={rows} staff={must(staff) as StaffRef[]} range={range} sources={sources} />;
}
