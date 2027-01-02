/**
 * Sổ thu chi theo ngày (/finance, openspec `cash-book`) — hàm thuần, có test. Mọi số là Rupiah, chỉ dữ liệu CRM.
 *  - Tồn đầu tháng do quản trị viên nhập = tiền đang có lúc bắt đầu ngày 1. Tồn cuối = tồn đầu + Thực thu − Chi Ads − Chi khác,
 *    chuyển sang tồn đầu ngày sau. Tháng không nhập thì chạy tiếp từ tháng trước; tháng có nhập thì lấy số nhập.
 *  - Trước lần nhập đầu tiên: tồn là null (không biết), không đoán.
 *  - Facebook lỗi: chi, tồn của các ngày đó là null, không coi là 0.
 *  - Thực thu: lib/kpi.ts, `cashOf`.
 */
import type { CARD_PAYMENT_METHODS } from "./cards.ts";
import type { CashEntry } from "./cash.ts";
import { addDays } from "./date-presets.ts";
import { vnDay } from "./kpi.ts";

/** Danh mục Chi khác, nhãn ở `messages` › `finance.category`. */
export const EXPENSE_CATEGORIES = ["salary", "commission", "rent", "utilities", "supplies", "equipment", "marketing", "tax", "other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type Expense = { id: string; spent_on: string; category: ExpenseCategory; amount: number; content: string };
/** `month` = ngày 1 của tháng. */
export type CashOpening = { month: string; amount: number };

export const RECEIPTS = ["cash", "bank", "card", "deposit", "refund"] as const;
export type Receipt = (typeof RECEIPTS)[number];
export type CashTotals = {
  open: number | null;
  /** Thực thu. */
  income: number;
  /** Thực thu theo phương thức; cọc là dòng riêng vì sổ cọc không ghi phương thức, hoàn là số âm. */
  receipts: Record<Receipt, number>;
  ads: number | null;
  other: number;
  out: number | null;
  net: number | null;
  close: number | null;
};
export type CashDay = CashTotals & { date: string };

/** Ngày phải bắt đầu đọc số liệu để có tồn đầu của `from`: tháng gần nhất đã nhập tồn; chưa có thì chính `from`. */
export const bookStart = (openings: readonly CashOpening[], from: string): string =>
  openings.map((o) => o.month).filter((m) => m <= from).sort().at(-1) ?? from;

const plus = (a: number | null, b: number | null) => (a == null || b == null ? null : a + b);
const receiptOf = (e: CashEntry): Receipt => (e.kind === "payment" ? (e.method as (typeof CARD_PAYMENT_METHODS)[number]) : e.kind);

export function buildCashBook({ from, to, openings, cash, ads, expenses }: {
  from: string;
  to: string;
  openings: readonly CashOpening[];
  /** Tiền nhận từ `bookStart` tới `to`; thừa ngày ngoài khoảng cũng được. */
  cash: readonly CashEntry[];
  /** Chi quảng cáo theo ngày, đã đổi sang Rupiah; null = Facebook lỗi. */
  ads: ReadonlyMap<string, number> | null;
  expenses: readonly Pick<Expense, "spent_on" | "amount">[];
}): { days: CashDay[]; total: CashTotals | null } {
  const start = bookStart(openings, from);
  const days = new Map<string, CashDay>();
  for (let date = start; date <= to; date = addDays(date, 1)) {
    days.set(date, {
      date, open: null, income: 0, receipts: { cash: 0, bank: 0, card: 0, deposit: 0, refund: 0 },
      ads: ads && Math.round(ads.get(date) ?? 0), other: 0, out: null, net: null, close: null,
    });
  }
  for (const e of cash) {
    const day = days.get(vnDay(e.at));
    if (!day) continue;
    day.income += e.amount;
    day.receipts[receiptOf(e)] += e.amount;
  }
  for (const e of expenses) {
    const day = days.get(e.spent_on);
    if (day) day.other += e.amount;
  }
  const opening = new Map(openings.map((o) => [o.month, o.amount]));
  let balance: number | null = null;
  for (const day of days.values()) {
    day.open = opening.get(day.date) ?? balance;
    day.out = plus(day.ads, day.other);
    day.net = day.out == null ? null : day.income - day.out;
    day.close = balance = plus(day.open, day.net);
  }

  const list = [...days.values()].filter((d) => d.date >= from);
  if (!list.length) return { days: [], total: null };
  const add = (of: (d: CashDay) => number | null) => list.reduce<number | null>((n, d) => plus(n, of(d)), 0);
  return {
    days: list,
    total: {
      open: list[0].open, close: list.at(-1)!.close,
      income: add((d) => d.income)!, other: add((d) => d.other)!, ads: add((d) => d.ads), out: add((d) => d.out), net: add((d) => d.net),
      receipts: Object.fromEntries(RECEIPTS.map((k) => [k, add((d) => d.receipts[k])!])) as Record<Receipt, number>,
    },
  };
}
