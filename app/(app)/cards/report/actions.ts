"use server";

import { requirePermission } from "@/lib/auth";
import { vnToday } from "@/lib/cards";
import { loadDeposits } from "@/lib/deposits";
import { AppError, normalizeError } from "@/lib/errors";
import { te } from "@/lib/errors/translate";
import { supaRange } from "@/lib/marketing";
import { salesReportScope } from "@/lib/permissions";
import { previousRange, rangeError } from "@/lib/reports";
import { buildSalesReport, type SalesCard, type SalesPerson, type SalesReportData, type SalesVisit } from "@/lib/sales-report";
import { fetchAll, must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { SALES_DEPARTMENTS } from "@/types/user";

const MAX_DAYS = 366;
const PERSON = "id, user_name, avatar_url";

/** Báo cáo Sales theo khoảng ngày VN `YYYY-MM-DD`. Sales chỉ nhận số của mình; quản trị viên + Sales Leader nhận cả team. */
export async function getSalesReport(from: string, to: string): Promise<{ data: SalesReportData | null; error?: string }> {
  const me = await requirePermission("cards.view");
  const scope = salesReportScope(me);
  if (!scope) throw new AppError(await te("forbidden"), { code: "FORBIDDEN", status: 403 });
  const badRange = rangeError(from, to, MAX_DAYS);
  if (badRange) return { data: null, error: await te(...badRange) };

  const db = await createClient();
  const prev = previousRange(from, to);
  const range = supaRange(prev.from, to);
  try {
    const [cards, deposits, visits, oldCards, staff] = await Promise.all([
      // ponytail: tải mọi thẻ CRM rồi tính trong bộ nhớ vì công nợ phải xét thẻ mọi kỳ; vài nghìn thẻ mà chậm thì chuyển sang RPC.
      fetchAll<SalesCard>((a, b) => db.from("treatment_cards")
        .select("id, code, customer_id, created_at, deposit_used, voucher_amount, refund_amount, refunded_at, "
          + `seller:profiles!created_by(${PERSON}), appointment:clinic_appointments(sales:profiles!sales_id(${PERSON})), `
          + "items:treatment_card_items(price, refund_amount, is_upsale, created_at), "
          + "payments:treatment_card_payments(amount, paid_at)")
        .is("cancelled_at", null).is("sheet_ref", null)
        .order("id").range(a, b)
        .overrideTypes<SalesCard[], { merge: false }>()),
      loadDeposits(db, { source: "crm", range }),
      fetchAll<SalesVisit>((a, b) => db.from("clinic_appointments")
        .select(`customer_id, scheduled_at, visit_status, no_purchase_reason, customer:customers(deposit_amount), sales:profiles!sales_id(${PERSON})`)
        .is("deleted_at", null).is("sheet_ref", null)
        .gte("scheduled_at", range.start) // không chặn cuối kỳ: cần biết khách còn hẹn sau đó
        .order("id").range(a, b)
        .overrideTypes<SalesVisit[], { merge: false }>()),
      fetchAll<{ customer_id: string }>((a, b) => db.from("treatment_cards").select("customer_id")
        .is("cancelled_at", null).not("sheet_ref", "is", null).order("id").range(a, b)),
      db.from("profiles").select(PERSON).eq("status", "active").in("department", SALES_DEPARTMENTS).order("user_name"),
    ]);
    return {
      data: buildSalesReport({
        from, to, prev, today: vnToday(), cards, deposits, visits, oldBuyers: new Set(oldCards.map((c) => c.customer_id)),
        staff: must(staff) as SalesPerson[],
        only: scope === "own" ? me.id : null,
      }),
    };
  } catch (error) {
    return { data: null, error: normalizeError(error).message };
  }
}
