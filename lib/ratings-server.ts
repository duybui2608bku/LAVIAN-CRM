import "server-only";

import { unstable_cache } from "next/cache";
import { z } from "zod";

import { publicName, type RatingStaff, type ReviewVisit } from "@/lib/ratings";
import { createAdminClient } from "@/lib/supabase/admin";
import { must } from "@/lib/supabase/fetch-all";
import { SALES_DEPARTMENTS, TECHNICIAN_DEPARTMENTS } from "@/types/user";

/**
 * Sales + Master đang hoạt động cho /review. Admin client vì khách không đăng nhập: chỉ trả tên, ảnh, id.
 * Cache 5 phút (link công khai, ai cũng mở được); lỗi → ném để không cache danh sách rỗng.
 */
export const getRatingStaff = unstable_cache(
  async (): Promise<{ sales: RatingStaff[]; master: RatingStaff[] }> => {
    const { data, error } = await createAdminClient()
      .from("profiles").select("id, user_name, avatar_url, department")
      .eq("status", "active").in("department", [...SALES_DEPARTMENTS, ...TECHNICIAN_DEPARTMENTS]).order("user_name");
    if (error) throw new Error(error.message);
    const pick = (depts: readonly string[]) => data
      .filter((p) => depts.includes(p.department))
      .map((p) => ({ id: p.id, name: publicName(p.user_name), avatar_url: p.avatar_url }));
    return { sales: pick(SALES_DEPARTMENTS), master: pick(TECHNICIAN_DEPARTMENTS) };
  },
  ["rating-staff"],
  { revalidate: 300 },
);

/**
 * Lịch của link riêng: id sai, lịch đã xoá, chưa mua (không có thẻ chưa huỷ) → null.
 * Trang công khai: chỉ trả tên, ảnh Sales / Master, không trả gì về khách.
 */
export async function getReviewVisit(id: unknown): Promise<ReviewVisit | null> {
  const visitId = z.uuid().safeParse(id).data;
  if (!visitId) return null;
  const db = createAdminClient();
  const [visit, cards, ratings] = await Promise.all([
    db.from("clinic_appointments")
      .select("sales:profiles!sales_id(id,user_name,avatar_url), master:profiles!technician_id(id,user_name,avatar_url)")
      .eq("id", visitId).is("deleted_at", null).is("sheet_ref", null).maybeSingle()
      .overrideTypes<Record<"sales" | "master", { id: string; user_name: string; avatar_url: string | null } | null>, { merge: false }>(),
    db.from("treatment_cards").select("id").eq("appointment_id", visitId).is("cancelled_at", null).limit(1),
    db.from("ratings").select("id").eq("appointment_id", visitId).limit(1),
  ]);
  if (visit.error) throw new Error(visit.error.message);
  if (!visit.data || !must(cards).length) return null;
  const person = (p: { id: string; user_name: string; avatar_url: string | null } | null): RatingStaff | null =>
    p && { id: p.id, name: publicName(p.user_name), avatar_url: p.avatar_url };
  return { id: visitId, sales: person(visit.data.sales), master: person(visit.data.master), rated: must(ratings).length > 0 };
}
