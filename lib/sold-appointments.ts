import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";

/**
 * Id các lịch đã bán thẻ (thẻ chưa huỷ) → trạng thái "Đã mua". Đọc bằng quyền server vì Telesales không có quyền thẻ;
 * chỉ trả id lịch, không trả thẻ hay tiền. Chỉ gọi ở trang đã kiểm quyền (`openPage`).
 */
export async function soldAppointmentIds(): Promise<Set<string>> {
  const db = createAdminClient();
  const cards = await fetchAll<{ appointment_id: string }>((a, b) => db.from("treatment_cards").select("appointment_id")
    .not("appointment_id", "is", null).is("cancelled_at", null).is("sheet_ref", null).order("id").range(a, b));
  return new Set(cards.map((c) => c.appointment_id));
}
