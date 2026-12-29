import "server-only";

import { isSoldCard } from "@/lib/cards";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";

type CardRow = {
  appointment_id: string; cancelled_at: string | null; deposit_used: number; refund_amount: number | null; payments: { amount: number }[];
};

/**
 * Id các lịch đã bán thẻ (`isSoldCard`: chưa huỷ, chưa hoàn hết tiền) → trạng thái "Đã mua". `only`: chỉ xét 1 lịch hoặc 1 khách.
 * Đọc bằng quyền server vì Telesales không có quyền thẻ; chỉ trả id lịch, không trả thẻ hay tiền. Chỉ gọi ở chỗ đã kiểm quyền
 * (`openPage`, `require*`), riêng link đánh giá công khai chỉ hỏi 1 lịch.
 */
export async function soldAppointmentIds(only: { appointment_id?: string; customer_id?: string } = {}): Promise<Set<string>> {
  const db = createAdminClient();
  const cards = await fetchAll<CardRow>((a, b) => db.from("treatment_cards")
    .select("appointment_id,cancelled_at,deposit_used,refund_amount,payments:treatment_card_payments(amount)")
    .match(only).not("appointment_id", "is", null).is("cancelled_at", null).is("sheet_ref", null).order("id").range(a, b));
  return new Set(cards.filter(isSoldCard).map((c) => c.appointment_id));
}
