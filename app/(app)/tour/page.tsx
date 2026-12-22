import { rangeParam } from "@/lib/date-presets";
import { vnDay } from "@/lib/reports";
import { cardMe } from "@/app/(app)/cards/data";
import { TourView } from "@/components/tour/tour-view";
import type { StaffRef } from "@/components/common/user-avatar";
import { openPage } from "@/lib/auth";
import { firstTourIds } from "@/lib/tours";
import { createClient } from "@/lib/supabase/server";
import { CARD_FIELDS, type TreatmentCard } from "@/types/card";
import { TOUR_FIELDS, type Tour } from "@/types/tour";
import type { Service } from "@/types/service";

/** Tour + mã thẻ, để tải thẻ và lộ trình ngay lượt sau. */
const PAGE_TOUR_FIELDS = `${TOUR_FIELDS},item:treatment_card_items(card_id)`;
type PageTour = Tour & { item: { card_id: string } | null };

// Menu Tour. KTV (không phải admin): tour chờ nhận + tour của mình theo tháng.
// CSKH / admin: tạo tour, bảng tour theo khoảng ngày; admin xác nhận + xuất. Khoảng qua ?from=&to= (mặc định cả tháng này).
export default async function TourPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const [profile, params] = await Promise.all([openPage("/tour"), searchParams]);
  const isAdmin = profile.role === "admin";
  const isTechnician = !isAdmin && profile.department === "technician";
  const db = await createClient();

  const range = rangeParam(params, vnDay(new Date().toISOString()));

  let tourQuery = db.from("tours").select(PAGE_TOUR_FIELDS).is("deleted_at", null)
    .gte("tour_date", range.from).lte("tour_date", range.to)
    .order("tour_date", { ascending: false }).order("tour_time", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (isTechnician) tourQuery = tourQuery.eq("technician_id", profile.id);

  const [tours, pending, services, staff] = await Promise.all([
    tourQuery,
    // Tour chờ nhận mọi ngày — chỉ KTV cần (người khác thấy trong bảng).
    isTechnician
      ? db.from("tours").select(PAGE_TOUR_FIELDS).is("deleted_at", null).is("technician_id", null).eq("planned", false)
        .order("tour_date").order("tour_time", { nullsFirst: false }).order("created_at").limit(200)
      : null,
    db.from("services").select("*").order("sort_order"),
    // Không lọc bộ phận: người đã đổi bộ phận vẫn hiện tên trên tour cũ.
    db.from("profiles").select("id,user_name,avatar_url,status,department").order("user_name"),
  ]);
  for (const result of [tours, pending, services, staff]) {
    if (result?.error) throw new Error(result.error.message);
  }
  // Hoá đơn = giá trọn gói của dòng thẻ, chỉ ghi ở tour thật đầu tiên của dòng (mọi tháng) — tourBill.
  const rangeTours = (tours.data ?? []) as unknown as PageTour[];
  const itemIds = [...new Set(rangeTours.flatMap((x) => x.card_item_id ?? []))];
  const markBilled = async () => {
    if (isTechnician || !itemIds.length) return;
    const { data, error } = await db.from("tours").select("id,card_item_id,tour_date,created_at")
      .in("card_item_id", itemIds).is("deleted_at", null).eq("planned", false);
    if (error) throw new Error(error.message);
    const first = firstTourIds(data);
    for (const x of rangeTours) if (x.card_item_id) x.billed = first.has(x.id);
  };

  // Thẻ liệu trình của tour trên trang (khoảng ngày + chờ nhận) — icon mở drawer thẻ. Master (tour.upsell) xem DV + bán thêm,
  // người có cards.* xem đủ. Không quyền nào → không tải.
  const pendingTours = (pending?.data ?? []) as unknown as PageTour[];
  const me = cardMe(profile);
  const [{ cards, cardTours }] = await Promise.all([
    me.finance || me.canUpsell ? loadTourCards(db, [...rangeTours, ...pendingTours]) : { cards: [], cardTours: [] },
    markBilled(),
  ]);

  return <TourView
    me={{
      id: profile.id, isAdmin, isTechnician,
      canEdit: profile.permissions.includes("tour.edit"), canDelete: profile.permissions.includes("tour.delete"),
      canPlan: profile.permissions.includes("tour.edit") || profile.permissions.includes("cards.edit"),
    }}
    range={range}
    tours={rangeTours}
    pending={pendingTours}
    cards={cards}
    cardTours={cardTours}
    cardMe={me}
    services={(services.data ?? []) as Service[]}
    staff={(staff.data ?? []) as StaffRef[]}
  />;
}

/** Thẻ của các tour + mọi tour (chưa xoá) của các thẻ đó (lộ trình trong drawer thẻ). */
async function loadTourCards(db: Awaited<ReturnType<typeof createClient>>, tours: PageTour[]) {
  const cardIds = [...new Set(tours.flatMap((x) => x.item?.card_id ?? []))];
  if (!cardIds.length) return { cards: [], cardTours: [] };
  const [cards, cardTours] = await Promise.all([
    db.from("treatment_cards").select(CARD_FIELDS).in("id", cardIds),
    db.from("tours").select(`${TOUR_FIELDS},item:treatment_card_items!inner(card_id)`).in("item.card_id", cardIds).is("deleted_at", null),
  ]);
  for (const result of [cards, cardTours]) if (result.error) throw new Error(result.error.message);
  return { cards: (cards.data ?? []) as unknown as TreatmentCard[], cardTours: (cardTours.data ?? []) as unknown as Tour[] };
}
