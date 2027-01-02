"use server";

import { requireAdmin } from "@/lib/auth";
import { vnToday } from "@/lib/cards";
import { convertMoney, IDR_CURRENCY } from "@/lib/currency";
import { loadDeposits } from "@/lib/deposits";
import { normalizeError } from "@/lib/errors";
import { te } from "@/lib/errors/translate";
import { getMoney } from "@/lib/exchange-rate";
import { buildFinance, type FinanceCard, type FinanceData, type FinanceTour } from "@/lib/finance";
import { fetchFbAdsDaily, supaRange } from "@/lib/marketing";
import { previousRange, rangeError } from "@/lib/reports";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

const MAX_DAYS = 366;

/** Chi tiêu quảng cáo từng ngày, đổi sang Rupiah. Tiền lạ không có tỷ giá → ném, không cộng bừa. */
async function loadAds(from: string, to: string) {
  const [{ days, currency }, { rate }] = await Promise.all([fetchFbAdsDaily(from, to), getMoney()]);
  return new Map([...days].map(([day, { spend }]) => {
    const idr = spend ? convertMoney(spend, currency, IDR_CURRENCY, rate) : 0;
    if (idr == null) throw new Error(`No IDR rate for ${currency}`);
    return [day, idr];
  }));
}

/** Báo cáo tài chính theo khoảng ngày VN `YYYY-MM-DD`, kèm kỳ liền trước. Chỉ quản trị viên. */
export async function getFinance(from: string, to: string): Promise<{ data: FinanceData | null; error?: string; adsError?: string }> {
  await requireAdmin();
  const badRange = rangeError(from, to, MAX_DAYS);
  if (badRange) return { data: null, error: await te(...badRange) };

  const db = await createClient();
  const prev = previousRange(from, to);
  const ads = loadAds(prev.from, to).then((days) => ({ days, error: undefined }), (e) => ({ days: null, error: normalizeError(e).message }));
  try {
    const [cards, deposits, depositors, tours] = await Promise.all([
      // ponytail: tải mọi thẻ CRM vì công nợ và cọc đã dùng xét thẻ mọi kỳ, như Báo cáo Sales; vài nghìn thẻ mà chậm thì chuyển sang RPC.
      fetchAll<FinanceCard>((a, b) => db.from("treatment_cards")
        .select("customer_id, created_at, deposit_used, voucher_amount, refund_amount, refunded_at, refund_method, "
          + "seller:profiles!created_by(id), appointment:clinic_appointments(sales:profiles!sales_id(id)), customer:customers(referrer_id, deleted_at), "
          + "items:treatment_card_items(price, refund_amount), payments:treatment_card_payments(amount, paid_at, method)")
        .is("cancelled_at", null).is("sheet_ref", null)
        .order("id").range(a, b)
        .overrideTypes<FinanceCard[], { merge: false }>()),
      loadDeposits(db, { source: "crm", range: supaRange(prev.from, to) }),
      fetchAll<{ id: string; deposit_amount: number }>((a, b) => db.from("customers").select("id, deposit_amount")
        .is("deleted_at", null).is("sheet_ref", null).gt("deposit_amount", 0).order("id").range(a, b)),
      fetchAll<FinanceTour>((a, b) => db.from("tours")
        .select("tour_date, technician_id, service_detail, ...treatment_card_items(bill_amount:net_price)")
        .is("deleted_at", null).eq("planned", false).gte("tour_date", prev.from).lte("tour_date", to)
        .order("id").range(a, b)
        .overrideTypes<FinanceTour[], { merge: false }>()),
    ]);
    const { days, error: adsError } = await ads;
    return { data: buildFinance({ from, to, prev, today: vnToday(), cards, deposits, depositors, tours, ads: days }), adsError };
  } catch (error) {
    return { data: null, error: normalizeError(error).message };
  }
}
