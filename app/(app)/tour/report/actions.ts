"use server";

import { requirePermission } from "@/lib/auth";
import { vnToday } from "@/lib/cards";
import { AppError, normalizeError } from "@/lib/errors";
import { te } from "@/lib/errors/translate";
import { supaRange } from "@/lib/marketing";
import { buildMasterReport, countedRatings, type MasterPerson, type MasterRating, type MasterReportData, type MasterReview, type MasterTour, type MasterUpsale } from "@/lib/master-report";
import { canViewMasterReport } from "@/lib/permissions";
import { previousRange, rangeError } from "@/lib/reports";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAll, must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { TECHNICIAN_DEPARTMENTS } from "@/types/user";

const MAX_DAYS = 366;

type RatingRow = Omit<MasterRating, "customer_id"> & {
  master_comment: string;
  visit: { customer_id: string; customer: MasterReview["customer"] } | null;
};

/** Báo cáo Master theo khoảng ngày VN `YYYY-MM-DD`, kèm kỳ liền trước. Chỉ quản trị viên + Master Leader. */
export async function getMasterReport(from: string, to: string): Promise<{ data: MasterReportData | null; error?: string }> {
  const me = await requirePermission("tour.view");
  if (!canViewMasterReport(me)) throw new AppError(await te("forbidden"), { code: "FORBIDDEN", status: 403 });
  const badRange = rangeError(from, to, MAX_DAYS);
  if (badRange) return { data: null, error: await te(...badRange) };

  const db = await createClient();
  const prev = previousRange(from, to);
  const range = supaRange(prev.from, to);
  try {
    const [tours, upsells, ratings, staff] = await Promise.all([
      // ponytail: đọc mọi tour tới cuối kỳ vì hoá đơn ghi ở tour đầu của dòng dịch vụ, có thể thuộc kỳ cũ; vài nghìn tour mà chậm thì chuyển sang RPC.
      fetchAll<MasterTour>((a, b) => db.from("tours")
        .select("id, tour_date, created_at, technician_id, customer_id, card_item_id, service_detail, confirmed_at, "
          + "...treatment_card_items(bill_amount:net_price)")
        .is("deleted_at", null).eq("planned", false).lte("tour_date", to)
        .order("id").range(a, b)
        .overrideTypes<MasterTour[], { merge: false }>()),
      fetchAll<MasterUpsale>((a, b) => db.from("treatment_card_items")
        .select("created_by, price, created_at, card:treatment_cards!inner(id)")
        .eq("is_upsale", true).is("refunded_at", null)
        .is("card.cancelled_at", null).is("card.refunded_at", null)
        .gte("created_at", range.start).lt("created_at", range.end)
        .order("id").range(a, b)
        .overrideTypes<MasterUpsale[], { merge: false }>()),
      // Admin client: RLS chỉ cho quản trị viên đọc `ratings`; Master Leader chỉ được xem số tổng, từng lượt chỉ trả cho quản trị viên (`reviews` bên dưới).
      fetchAll<RatingRow>((a, b) => createAdminClient().from("ratings")
        .select("id, master_id, master_stars, master_comment, created_at, visit:clinic_appointments(customer_id, customer:customers(full_name, phone))")
        .not("master_id", "is", null)
        .gte("created_at", range.start).lt("created_at", range.end)
        .order("id").range(a, b)
        .overrideTypes<RatingRow[], { merge: false }>()),
      // Không lọc bộ phận: người đã đổi bộ phận vẫn có dòng cho tour cũ.
      db.from("profiles").select("id, user_name, avatar_url, status, department").order("user_name"),
    ]);
    const rated = ratings.map((r) => ({ ...r, customer_id: r.visit?.customer_id ?? null }));
    const reviews = me.role === "admin"
      ? countedRatings(rated, from, to).map((r): MasterReview => ({
        id: r.id, master_id: r.master_id!, master_stars: r.master_stars, master_comment: r.master_comment,
        created_at: r.created_at, customer: r.visit?.customer ?? null,
      })).sort((x, y) => y.created_at.localeCompare(x.created_at))
      : undefined;
    return {
      data: { reviews, ...buildMasterReport({
        from, to, prev, today: vnToday(), tours, upsells, ratings: rated,
        staff: (must(staff) as (MasterPerson & { status: string; department: string | null })[]).map((p) => ({
          id: p.id, user_name: p.user_name, avatar_url: p.avatar_url,
          master: p.status === "active" && TECHNICIAN_DEPARTMENTS.includes(p.department ?? ""),
        })),
      }) },
    };
  } catch (error) {
    return { data: null, error: normalizeError(error).message };
  }
}
