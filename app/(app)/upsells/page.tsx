import dayjs from "dayjs";
import { redirect } from "next/navigation";
import type { StaffRef } from "@/components/common/user-avatar";
import { UpsellsView, type HistoryTour, type UpsellRow } from "@/components/upsells/upsells-view";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Lịch sử tour & upsale (openspec `upsell-sales-split`, `history-tours-upsells`): DV bán thêm vào thẻ mà mình là người bán
// hoặc Sales chia tour + tour mình làm Master.
// Admin thấy tất cả. Ai có cards.edit (Sales) / tour.upsell (Master) mới vào được. Tháng qua ?month=YYYY-MM.
export default async function UpsellsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const [profile, params] = await Promise.all([getCurrentProfile(), searchParams]);
  if (!profile) throw new Error("Bạn cần đăng nhập.");
  const isAdmin = profile.role === "admin";
  if (!isAdmin && !profile.permissions.some((p) => p === "cards.edit" || p === "tour.upsell")) redirect("/");
  const db = await createClient();

  const parsed = params.month && /^\d{4}-\d{2}$/.test(params.month) ? dayjs(`${params.month}-01`) : null;
  const month = (parsed?.isValid() ? parsed : dayjs()).startOf("month");

  let query = db.from("treatment_card_items")
    .select("id,price,refunded_at,created_by,shared_sales_id,created_at,service:services(name),"
      + "card:treatment_cards(code,cancelled_at,refunded_at,customer:customers(id,full_name,phone))")
    .eq("is_upsale", true)
    // Ranh giới tháng theo giờ +07 (server chạy UTC).
    .gte("created_at", `${month.format("YYYY-MM-DD")}T00:00:00+07:00`)
    .lt("created_at", `${month.add(1, "month").format("YYYY-MM-DD")}T00:00:00+07:00`)
    .order("created_at", { ascending: false });
  if (!isAdmin) query = query.or(`created_by.eq.${profile.id},shared_sales_id.eq.${profile.id}`);

  // Tour đã làm trong tháng (openspec `history-tours-upsells`): tour thật có Master, chưa xoá — không phải admin thì chỉ tour mình làm.
  // Sales không làm tour → trống. Người không có quyền xem tour → RLS trả rỗng.
  let tours = db.from("tours")
    .select("id,tour_date,technician_id,service_detail,service_session,confirmed_at,planned,"
      + "service:services(name),customer:customers(id,full_name,phone),item:treatment_card_items(price,card:treatment_cards(code))")
    .is("deleted_at", null).eq("planned", false).not("technician_id", "is", null)
    .gte("tour_date", month.format("YYYY-MM-DD")).lt("tour_date", month.add(1, "month").format("YYYY-MM-DD"))
    .order("tour_date", { ascending: false });
  if (!isAdmin) tours = tours.eq("technician_id", profile.id);

  const [items, tourRows, staff] = await Promise.all([
    query,
    tours,
    db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name"),
  ]);
  if (items.error) throw new Error(items.error.message);
  if (tourRows.error) throw new Error(tourRows.error.message);
  if (staff.error) throw new Error(staff.error.message);

  return <UpsellsView me={{ id: profile.id, isAdmin }} month={month.format("YYYY-MM")}
    rows={(items.data ?? []) as unknown as UpsellRow[]} tours={(tourRows.data ?? []) as unknown as HistoryTour[]}
    staff={(staff.data ?? []) as StaffRef[]} />;
}
