"use server";

import { requireAdmin } from "@/lib/auth";
import { cardMoney, paidOf, vnToday } from "@/lib/cards";
import { cashOf } from "@/lib/cash";
import { bookStart, buildCashBook, EXPENSE_CATEGORIES, type CashDay, type CashOpening, type CashTotals, type Expense } from "@/lib/cash-book";
import { convertMoney, IDR_CURRENCY } from "@/lib/currency";
import { loadDeposits } from "@/lib/deposits";
import { normalizeError } from "@/lib/errors";
import { te } from "@/lib/errors/translate";
import { getMoney } from "@/lib/exchange-rate";
import { dayInRange } from "@/lib/kpi";
import { fetchFbAdsDaily, supaRange } from "@/lib/marketing";
import { rangeError } from "@/lib/reports";
import { fetchAll, must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

const MAX_DAYS = 366;
const MAX_AMOUNT = 99_999_999_999_999; // numeric(14,0)
const EXPENSE_FIELDS = "id, spent_on, category, amount, content";

type Db = Awaited<ReturnType<typeof createClient>>;
type Result = { error?: string };
type Card = Parameters<typeof cardMoney>[0] & Parameters<typeof cashOf>[0][number];

export type CashBook = {
  days: CashDay[];
  total: CashTotals | null;
  /** Của các thẻ tạo trong kỳ, như Báo cáo Sales. */
  sales: { value: number; paid: number; due: number };
  /** Chi khác trong kỳ, cho phần Chi tiết từng ngày. */
  expenses: Expense[];
  openings: CashOpening[];
};

/** Chi tiêu quảng cáo từng ngày, đổi sang Rupiah. Tiền lạ không có tỷ giá → ném, không cộng bừa. */
async function loadAds(from: string, to: string) {
  const [{ days, currency }, { rate }] = await Promise.all([fetchFbAdsDaily(from, to), getMoney()]);
  return new Map([...days].map(([day, { spend }]) => {
    const idr = spend ? convertMoney(spend, currency, IDR_CURRENCY, rate) : 0;
    if (idr == null) throw new Error(`No IDR rate for ${currency}`);
    return [day, idr];
  }));
}

const loadExpenses = (db: Db, from: string, to: string) =>
  fetchAll<Expense>((a, b) => db.from("expenses").select(EXPENSE_FIELDS).gte("spent_on", from).lte("spent_on", to)
    .order("spent_on", { ascending: false }).order("created_at", { ascending: false }).order("id").range(a, b)
    .overrideTypes<Expense[], { merge: false }>());

/** Sổ thu chi theo khoảng ngày VN `YYYY-MM-DD`, không quá hôm nay. Chỉ quản trị viên. */
export async function getCashBook(from: string, to: string): Promise<{ data: CashBook | null; error?: string; adsError?: string }> {
  await requireAdmin();
  const badRange = rangeError(from, to, MAX_DAYS);
  if (badRange) return { data: null, error: await te(...badRange) };
  try {
    const db = await createClient();
    const openings = must(await db.from("cash_openings").select("month, amount").order("month")) as CashOpening[];
    const today = vnToday();
    const end = to < today ? to : today;
    const start = bookStart(openings, from);
    if (start > end) return { data: { days: [], total: null, sales: { value: 0, paid: 0, due: 0 }, expenses: [], openings } };

    const [cards, deposits, expenses, ads] = await Promise.all([
      // ponytail: tải mọi thẻ CRM vì khoản thu trong kỳ có thể thuộc thẻ kỳ trước, như Báo cáo Sales; vài nghìn thẻ mà chậm thì chuyển sang RPC.
      fetchAll<Card>((a, b) => db.from("treatment_cards")
        .select("customer_id, created_at, deposit_used, voucher_amount, refund_amount, refunded_at, refund_method, "
          + "items:treatment_card_items(price, refund_amount), payments:treatment_card_payments(amount, paid_at, method)")
        .is("cancelled_at", null).is("sheet_ref", null)
        .order("id").range(a, b)
        .overrideTypes<Card[], { merge: false }>()),
      loadDeposits(db, { source: "crm", range: supaRange(start, end) }),
      loadExpenses(db, start, end),
      loadAds(start, end).then((days) => ({ days, error: undefined }), (e) => ({ days: null, error: normalizeError(e).message })),
    ]);
    const sold = cards.filter((c) => dayInRange(c.created_at, from, end)).map((c) => cardMoney(c));
    const value = sold.reduce((n, m) => n + m.value, 0);
    const paid = sold.reduce((n, m) => n + paidOf(m), 0);
    return {
      data: {
        ...buildCashBook({ from, to: end, openings, cash: cashOf(cards, deposits), ads: ads.days, expenses }),
        sales: { value, paid, due: value - paid }, expenses: expenses.filter((e) => e.spent_on >= from), openings,
      },
      adsError: ads.error,
    };
  } catch (error) {
    return { data: null, error: normalizeError(error).message };
  }
}

const isDay = (s: string) => rangeError(s, s) === null;
const isAmount = (n: number, min: number) => Number.isInteger(n) && n >= min && n <= MAX_AMOUNT;

/** Tồn quỹ đầu tháng (`month` = ngày 1). `amount` null = bỏ số đã nhập. */
export async function saveOpening(month: string, amount: number | null): Promise<Result> {
  await requireAdmin();
  if (!isDay(month) || !month.endsWith("-01") || (amount != null && !isAmount(amount, 0))) return { error: await te("badData") };
  const table = (await createClient()).from("cash_openings");
  const { error } = amount == null ? await table.delete().eq("month", month)
    : await table.upsert({ month, amount, updated_at: new Date().toISOString() });
  return error ? { error: normalizeError(error).message } : {};
}

export async function getExpenses(from: string, to: string): Promise<{ rows: Expense[]; error?: string }> {
  await requireAdmin();
  const badRange = rangeError(from, to, MAX_DAYS);
  if (badRange) return { rows: [], error: await te(...badRange) };
  try {
    return { rows: await loadExpenses(await createClient(), from, to) };
  } catch (error) {
    return { rows: [], error: normalizeError(error).message };
  }
}

/** Thêm (`id` null) hoặc sửa một khoản Chi khác. */
export async function saveExpense(id: string | null, input: Omit<Expense, "id">): Promise<Result> {
  await requireAdmin();
  const { spent_on, category, amount } = input;
  const content = input.content.trim();
  if (!isDay(spent_on) || !EXPENSE_CATEGORIES.includes(category) || !isAmount(amount, 1) || content.length > 1000) return { error: await te("badData") };
  const table = (await createClient()).from("expenses");
  const row = { spent_on, category, amount, content };
  const { error } = id ? await table.update(row).eq("id", id) : await table.insert(row);
  return error ? { error: normalizeError(error).message } : {};
}

export async function deleteExpense(id: string): Promise<Result> {
  await requireAdmin();
  const { error } = await (await createClient()).from("expenses").delete().eq("id", id);
  return error ? { error: normalizeError(error).message } : {};
}
