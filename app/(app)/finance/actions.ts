"use server";

import { requireAdmin } from "@/lib/auth";
import { cardMoney, paidOf, vnToday } from "@/lib/cards";
import { cashOf } from "@/lib/cash";
import { convertMoney, IDR_CURRENCY } from "@/lib/currency";
import { loadDeposits } from "@/lib/deposits";
import { normalizeError } from "@/lib/errors";
import { te } from "@/lib/errors/translate";
import { getMoney } from "@/lib/exchange-rate";
import { dayInRange } from "@/lib/kpi";
import { fetchFbAdsDaily, supaRange } from "@/lib/marketing";
import { RECEIPT_METHODS, reconcile, type Receipt } from "@/lib/reconcile";
import { rangeError } from "@/lib/reports";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

const MAX_DAYS = 366;
const MAX_AMOUNT = 99_999_999_999_999; // numeric(14,0)

type Card = Parameters<typeof cardMoney>[0] & Parameters<typeof cashOf>[0][number];

export type FinanceReport = ReturnType<typeof reconcile> & {
  from: string;
  /** Ngày cuối kỳ, không quá hôm nay. */
  to: string;
  /** Doanh số, Doanh thu của thẻ tạo trong kỳ; `due` = công nợ hiện tại của mọi thẻ. Như Báo cáo Sales. */
  value: number;
  paid: number;
  due: number;
  /** Chi quảng cáo, Rupiah; null = Facebook lỗi. */
  ads: number | null;
  /** Thực nhận đã nhập trong kỳ, để sửa lại theo ngày. */
  receipts: Receipt[];
};

/** Chi tiêu quảng cáo cả kỳ, đổi sang Rupiah. Tiền lạ không có tỷ giá → ném, không cộng bừa. */
async function loadAds(from: string, to: string) {
  const [{ days, currency }, { rate }] = await Promise.all([fetchFbAdsDaily(from, to), getMoney()]);
  const spend = [...days.values()].reduce((n, d) => n + d.spend, 0);
  const idr = spend ? convertMoney(spend, currency, IDR_CURRENCY, rate) : 0;
  if (idr == null) throw new Error(`No IDR rate for ${currency}`);
  return Math.round(idr);
}

/** Báo cáo tài chính theo khoảng ngày VN `YYYY-MM-DD`, không quá hôm nay. Chỉ quản trị viên. `data` null mà không có `error` = kỳ chưa tới. */
export async function getFinance(from: string, to: string): Promise<{ data: FinanceReport | null; error?: string; adsError?: string }> {
  await requireAdmin();
  const badRange = rangeError(from, to, MAX_DAYS);
  if (badRange) return { data: null, error: await te(...badRange) };
  const today = vnToday();
  const end = to < today ? to : today;
  if (from > end) return { data: null };
  try {
    const db = await createClient();
    const [cards, deposits, receipts, ads] = await Promise.all([
      // ponytail: tải mọi thẻ CRM vì công nợ và khoản thu trong kỳ có thể thuộc thẻ kỳ trước, như Báo cáo Sales; vài nghìn thẻ mà chậm thì chuyển sang RPC.
      fetchAll<Card>((a, b) => db.from("treatment_cards")
        .select("customer_id, created_at, deposit_used, voucher_amount, refund_amount, refunded_at, refund_method, "
          + "items:treatment_card_items(price, refund_amount), payments:treatment_card_payments(amount, paid_at, method)")
        .is("cancelled_at", null).is("sheet_ref", null)
        .order("id").range(a, b)
        .overrideTypes<Card[], { merge: false }>()),
      loadDeposits(db, { source: "crm", range: supaRange(from, end) }),
      fetchAll<Receipt>((a, b) => db.from("cash_receipts").select("day, method, received, fee, pending").lte("day", end)
        .order("day").order("method").range(a, b).overrideTypes<Receipt[], { merge: false }>()),
      loadAds(from, end).then((value) => ({ value, error: undefined }), (e) => ({ value: null, error: normalizeError(e).message })),
    ]);
    const sold = cards.filter((c) => dayInRange(c.created_at, from, end)).map((c) => cardMoney(c));
    return {
      data: {
        ...reconcile({ from, to: end, cash: cashOf(cards, deposits), receipts }),
        from, to: end,
        value: sold.reduce((n, m) => n + m.value, 0),
        paid: sold.reduce((n, m) => n + paidOf(m), 0),
        due: cards.reduce((n, c) => n + Math.max(cardMoney(c).due, 0), 0),
        ads: ads.value,
        receipts: receipts.filter((r) => r.day >= from),
      },
      adsError: ads.error,
    };
  } catch (error) {
    return { data: null, error: normalizeError(error).message };
  }
}

const isAmount = (n: number, min: number) => Number.isInteger(n) && n >= min && n <= MAX_AMOUNT;

/** Lưu thực nhận của 1 ngày. Phương thức không có trong `rows` = chưa nhập → xoá dòng cũ. */
export async function saveReceipts(day: string, rows: Omit<Receipt, "day">[]): Promise<{ error?: string }> {
  const me = await requireAdmin();
  const methods = rows.map((r) => r.method);
  if (rangeError(day, day) || day > vnToday() || new Set(methods).size !== rows.length
    || !rows.every((r) => RECEIPT_METHODS.includes(r.method) && isAmount(r.received, -MAX_AMOUNT) && isAmount(r.fee, 0) && isAmount(r.pending, 0))) return { error: await te("badData") };
  const db = await createClient();
  if (rows.length) {
    const { error } = await db.from("cash_receipts").upsert(rows.map(({ method, received, fee, pending }) =>
      ({ day, method, received, fee, pending, updated_at: new Date().toISOString(), updated_by: me.id })));
    if (error) return { error: normalizeError(error).message };
  }
  const blank = RECEIPT_METHODS.filter((m) => !methods.includes(m));
  if (blank.length) {
    const { error } = await db.from("cash_receipts").delete().eq("day", day).in("method", blank);
    if (error) return { error: normalizeError(error).message };
  }
  return {};
}
