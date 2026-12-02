import dayjs from "dayjs";
import { redirect } from "next/navigation";
import type { StaffRef } from "@/components/common/user-avatar";
import { UpsellsView, type UpsellRow } from "@/components/upsells/upsells-view";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Lịch sử upsale (openspec `upsell-sales-split`): DV bán thêm vào thẻ mà mình là người bán hoặc Sales chia tour.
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
      + "card:treatment_cards(code,cancelled_at,refunded_at,customer:customers(full_name,phone))")
    .eq("is_upsale", true)
    // Ranh giới tháng theo giờ +07 (server chạy UTC).
    .gte("created_at", `${month.format("YYYY-MM-DD")}T00:00:00+07:00`)
    .lt("created_at", `${month.add(1, "month").format("YYYY-MM-DD")}T00:00:00+07:00`)
    .order("created_at", { ascending: false });
  if (!isAdmin) query = query.or(`created_by.eq.${profile.id},shared_sales_id.eq.${profile.id}`);

  const [items, staff] = await Promise.all([
    query,
    db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name"),
  ]);
  if (items.error) throw new Error(items.error.message);
  if (staff.error) throw new Error(staff.error.message);

  return <UpsellsView me={{ id: profile.id, isAdmin }} month={month.format("YYYY-MM")}
    rows={(items.data ?? []) as unknown as UpsellRow[]} staff={(staff.data ?? []) as StaffRef[]} />;
}
