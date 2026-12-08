import type { CardMe } from "@/components/cards/card-drawer";
import type { CurrentProfile } from "@/lib/auth";
import type { Permission } from "@/lib/permissions";
import type { createClient } from "@/lib/supabase/server";
import { fetchAllResult } from "@/lib/supabase/fetch-all";
import { CARD_FIELDS, type TreatmentCard } from "@/types/card";
import { TOUR_FIELDS, type Tour } from "@/types/tour";

/**
 * Thẻ liệu trình + tour gắn thẻ — dùng chung trang /cards và Sales Management.
 * ponytail: tải hết thẻ CRM (vài trăm thẻ vẫn nhẹ). Thẻ sheet cũ (~2.000 thẻ, ~3,5 MB) chỉ tải khi bật
 * "Hiện dữ liệu sheet cũ" — tắt thì lọc ngay ở server, không gửi xuống trình duyệt rồi mới ẩn.
 */
export async function loadCards(db: Awaited<ReturnType<typeof createClient>>, showSheet: boolean) {
  const [cards, tours] = await Promise.all([
    // fetchAllResult: đọc đủ mọi trang (PostgREST trả tối đa 1000 dòng/lần), id làm khoá phụ để phân trang ổn định.
    fetchAllResult((a, b) => {
      const q = db.from("treatment_cards").select(CARD_FIELDS);
      return (showSheet ? q : q.is("sheet_ref", null)).order("created_at", { ascending: false }).order("id").range(a, b);
    }),
    fetchAllResult((a, b) => db.from("tours").select(TOUR_FIELDS).not("card_item_id", "is", null).is("deleted_at", null).order("id").range(a, b)),
  ]);
  return { cards: (cards.data ?? []) as unknown as TreatmentCard[], cardTours: (tours.data ?? []) as unknown as Tour[] };
}

/** Quyền thẻ + quyền tour (mở drawer tour từ lộ trình) của user hiện tại. */
export function cardMe(profile: CurrentProfile): CardMe {
  const isAdmin = profile.role === "admin";
  const can = (p: Permission) => profile.permissions.includes(p);
  return {
    id: profile.id, isAdmin, canEdit: can("cards.edit"), canCancel: isAdmin && can("cards.delete"),
    canUpsell: can("cards.edit") || can("tour.upsell"),
    finance: can("cards.view") || can("cards.edit") || can("cards.delete"),
    tour: {
      id: profile.id, isAdmin, isTechnician: !isAdmin && profile.department === "technician",
      canEdit: can("tour.edit"), canDelete: can("tour.delete"), canPlan: can("tour.edit") || can("cards.edit"),
    },
  };
}
