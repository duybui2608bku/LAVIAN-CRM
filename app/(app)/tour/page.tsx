import dayjs from "dayjs";
import { cardMe } from "@/app/(app)/cards/data";
import { TourView } from "@/components/tour/tour-view";
import type { StaffRef } from "@/components/common/user-avatar";
import { getCurrentProfile } from "@/lib/auth";
import { firstTourIds } from "@/lib/tours";
import { createClient } from "@/lib/supabase/server";
import { fetchAllResult } from "@/lib/supabase/fetch-all";
import { CARD_FIELDS, type TreatmentCard } from "@/types/card";
import { TOUR_FIELDS, type Tour } from "@/types/tour";
import type { AppointmentCustomer } from "@/types/appointment";
import type { Service } from "@/types/service";

// Menu Tour. KTV (không phải admin): tour chờ nhận + tour của mình theo tháng.
// CSKH / admin: tạo tour, bảng tour theo tháng; admin xác nhận + xuất. Tháng qua ?month=YYYY-MM.
export default async function TourPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const [profile, params] = await Promise.all([getCurrentProfile(), searchParams]);
  if (!profile) throw new Error("Bạn cần đăng nhập.");
  const isAdmin = profile.role === "admin";
  const isTechnician = !isAdmin && profile.department === "technician";
  const db = await createClient();

  const parsed = params.month && /^\d{4}-\d{2}$/.test(params.month) ? dayjs(`${params.month}-01`) : null;
  const month = (parsed?.isValid() ? parsed : dayjs()).startOf("month");

  let monthQuery = db.from("tours").select(TOUR_FIELDS).is("deleted_at", null)
    .gte("tour_date", month.format("YYYY-MM-DD")).lt("tour_date", month.add(1, "month").format("YYYY-MM-DD"))
    .order("tour_date", { ascending: false }).order("tour_time", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (isTechnician) monthQuery = monthQuery.eq("technician_id", profile.id);

  const [tours, pending, services, staff, customers] = await Promise.all([
    monthQuery,
    // Tour chờ nhận mọi ngày — chỉ KTV cần (người khác thấy trong bảng tháng).
    isTechnician
      ? db.from("tours").select(TOUR_FIELDS).is("deleted_at", null).is("technician_id", null).eq("planned", false)
        .order("tour_date").order("tour_time", { nullsFirst: false }).order("created_at").limit(200)
      : null,
    db.from("services").select("*").order("sort_order"),
    // Không lọc bộ phận: người đã đổi bộ phận vẫn hiện tên trên tour cũ.
    db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name"),
    // fetchAllResult: đọc đủ mọi trang (PostgREST trả tối đa 1000 dòng/lần), id làm khoá phụ để phân trang ổn định.
    isTechnician ? null : fetchAllResult((a, b) => db.from("customers").select("id,full_name,phone,source")
      .is("deleted_at", null).order("full_name").order("id").range(a, b)),
  ]);
  for (const result of [tours, pending, services, staff, customers]) {
    if (result?.error) throw new Error(result.error.message);
  }
  // Hoá đơn = giá trọn gói của dòng thẻ, chỉ ghi ở tour thật đầu tiên của dòng (mọi tháng) — tourBill.
  const monthTours = (tours.data ?? []) as unknown as Tour[];
  const itemIds = [...new Set(monthTours.flatMap((x) => x.card_item_id ?? []))];
  if (!isTechnician && itemIds.length) {
    const { data, error } = await db.from("tours").select("id,card_item_id,tour_date,created_at")
      .in("card_item_id", itemIds).is("deleted_at", null).eq("planned", false);
    if (error) throw new Error(error.message);
    const first = firstTourIds(data);
    for (const x of monthTours) if (x.card_item_id) x.billed = first.has(x.id);
  }

  // Thẻ liệu trình của tour trên trang (tháng + chờ nhận) — icon mở drawer thẻ. Master (tour.upsell) xem DV + bán thêm,
  // người có cards.* xem đủ. Không quyền nào → không tải.
  const pendingTours = (pending?.data ?? []) as unknown as Tour[];
  const me = cardMe(profile);
  const { cards, cardTours } = me.finance || me.canUpsell
    ? await loadTourCards(db, [...monthTours, ...pendingTours]) : { cards: [], cardTours: [] };

  return <TourView
    me={{
      id: profile.id, isAdmin, isTechnician,
      canEdit: profile.permissions.includes("tour.edit"), canDelete: profile.permissions.includes("tour.delete"),
      canPlan: profile.permissions.includes("tour.edit") || profile.permissions.includes("cards.edit"),
    }}
    month={month.format("YYYY-MM")}
    tours={monthTours}
    pending={pendingTours}
    cards={cards}
    cardTours={cardTours}
    cardMe={me}
    services={(services.data ?? []) as Service[]}
    staff={(staff.data ?? []) as StaffRef[]}
    customers={(customers?.data ?? []) as AppointmentCustomer[]}
  />;
}

/** Thẻ của các tour + mọi tour (chưa xoá) của các thẻ đó (lộ trình trong drawer thẻ). */
async function loadTourCards(db: Awaited<ReturnType<typeof createClient>>, tours: Tour[]) {
  const itemIds = [...new Set(tours.flatMap((x) => x.card_item_id ?? []))];
  if (!itemIds.length) return { cards: [], cardTours: [] };
  const { data: items, error } = await db.from("treatment_card_items").select("card_id").in("id", itemIds);
  if (error) throw new Error(error.message);
  const { data: cards, error: cardsErr } = await db.from("treatment_cards").select(CARD_FIELDS)
    .in("id", [...new Set(items.map((i) => i.card_id))]);
  if (cardsErr) throw new Error(cardsErr.message);
  const list = (cards ?? []) as unknown as TreatmentCard[];
  const { data: cardTours, error: toursErr } = await db.from("tours").select(TOUR_FIELDS)
    .in("card_item_id", list.flatMap((c) => c.items.map((i) => i.id))).is("deleted_at", null);
  if (toursErr) throw new Error(toursErr.message);
  return { cards: list, cardTours: (cardTours ?? []) as unknown as Tour[] };
}
