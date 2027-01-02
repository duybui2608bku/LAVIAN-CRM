/**
 * Báo cáo tài chính (/finance, openspec `finance-report`) — hàm thuần, có test. Mọi số là Rupiah, chỉ dữ liệu CRM.
 * Không có công thức riêng: dùng lại hàm của các báo cáo khác nên cùng kỳ thì cùng số.
 *  - Doanh số, Doanh thu, Thực thu: lib/kpi.ts. Hoa hồng Sales: `salesCommission`. Công Master: `tourCommission`.
 *  - Hoa hồng giới thiệu = 5% tiền thu ở thẻ của khách được giới thiệu (lib/referrals.ts), tính phần của kỳ.
 *  - Chi phí là số phát sinh trong kỳ, không phải ngày trả tiền. Hoa hồng Telesales không cộng: bậc tính theo cả tháng.
 *  - `rest` không phải lợi nhuận: CRM không có lương, mặt bằng, vật tư, phí cà thẻ.
 */
import { CARD_PAYMENT_METHODS, cardMoney, paidOf } from "./cards.ts";
import { cardCash, cashOf, sumCash, type CashEntry, type Deposit } from "./cash.ts";
import { addDays } from "./date-presets.ts";
import { groupBy } from "./group-by.ts";
import { dayInRange, vnDay } from "./kpi.ts";
import { REFERRAL_RATE } from "./referrals.ts";
import { salesCommission } from "./reports.ts";
import { cardSeller } from "./sales-report.ts";
import { tourCommission } from "./tours.ts";

type Person = { id: string };
/** Thẻ CRM chưa huỷ. */
export type FinanceCard = Parameters<typeof cardMoney>[0] & {
  customer_id: string;
  created_at: string;
  refund_amount: number | null;
  refunded_at: string | null;
  refund_method: string | null;
  payments: { amount: number; paid_at: string; method: string }[];
  seller: Person | null;
  appointment: { sales: Person | null } | null;
  customer: { referrer_id: string | null; deleted_at: string | null } | null;
};
export type FinanceTour = { tour_date: string; technician_id: string | null; service_detail: string; bill_amount: number | null };

export const MONEY_SOURCES = [...CARD_PAYMENT_METHODS, "deposit"] as const;
export type MoneySource = (typeof MONEY_SOURCES)[number];
export type MethodRow = { method: MoneySource; count: number; received: number; refunded: number; net: number };
export type FinanceDay = Record<MoneySource, number> & { date: string; value: number; refund: number; collected: number; ads: number | null };
/** `ads`, `rest` null = Facebook lỗi. */
export type FinanceTotals = {
  value: number; paid: number; collected: number;
  ads: number | null; master: number; sales: number; referral: number;
  /** Công Master + hoa hồng Sales + hoa hồng giới thiệu. */
  pay: number;
  rest: number | null;
};
export type FinanceData = {
  cur: FinanceTotals;
  prev: FinanceTotals;
  methods: MethodRow[];
  /** Tăng dần theo ngày. */
  days: FinanceDay[];
  /** Số dư tới nay, không theo kỳ. */
  now: { due: number; dueCards: number; heldDeposit: number };
};

const add = (xs: Iterable<number>) => [...xs].reduce((s, x) => s + x, 0);
const sourceOf = (e: CashEntry): MoneySource => {
  if (e.kind === "deposit") return "deposit";
  const method = CARD_PAYMENT_METHODS.find((m) => m === e.method);
  // Thà báo lỗi còn hơn để tổng các phương thức lệch Thực thu.
  if (!method) throw new Error(`Unknown payment method: ${e.method}`);
  return method;
};

export function buildFinance({ from, to, prev, today, cards, deposits, depositors, tours, ads }: {
  from: string;
  to: string;
  prev: { from: string; to: string };
  today: string;
  cards: readonly FinanceCard[];
  /** Sổ cọc; null = chưa chạy migration. */
  deposits: readonly Deposit[] | null;
  /** Khách CRM chưa xoá có tiền cọc. */
  depositors: readonly { id: string; deposit_amount: number }[];
  /** Tour thật chưa xoá của 2 kỳ. */
  tours: readonly FinanceTour[];
  /** Chi tiêu quảng cáo theo ngày, đã đổi sang Rupiah; null = Facebook lỗi. */
  ads: ReadonlyMap<string, number> | null;
}): FinanceData {
  const money = cards.map((card) => ({ card, ...cardMoney(card) }));
  const cash = cashOf(cards, deposits);
  const atCards = cardCash(cards);
  const bySeller = atCards.map((e) => ({ at: e.at, amount: e.amount, seller: (e.card && cardSeller(e.card)?.id) ?? "" }));
  const referred = groupBy(atCards.filter((e) => e.card?.customer?.referrer_id && !e.card.customer.deleted_at), (e) => e.card!.customer!.referrer_id!);

  const totalsOf = (a: string, b: string): FinanceTotals => {
    const sold = money.filter((m) => dayInRange(m.card.created_at, a, b));
    const collected = sumCash(cash, a, b);
    const spend = ads && add([...ads].map(([day, v]) => (day >= a && day <= b ? v : 0)));
    const master = add(tours.filter((t) => t.technician_id && t.tour_date >= a && t.tour_date <= b && t.tour_date <= today).map(tourCommission));
    const sales = add(salesCommission(bySeller, a, b).values());
    const referral = add([...referred.values()].map((list) => Math.round(sumCash(list, a, b) * REFERRAL_RATE)));
    const pay = master + sales + referral;
    return {
      value: add(sold.map((m) => m.value)), paid: add(sold.map(paidOf)), collected,
      ads: spend, master, sales, referral, pay, rest: spend == null ? null : collected - spend - pay,
    };
  };

  const methods = new Map(MONEY_SOURCES.map((method): [MoneySource, MethodRow] => [method, { method, count: 0, received: 0, refunded: 0, net: 0 }]));
  const days = new Map<string, FinanceDay>();
  for (let date = from; date <= to; date = addDays(date, 1))
    days.set(date, { date, value: 0, cash: 0, bank: 0, card: 0, deposit: 0, refund: 0, collected: 0, ads: ads && (ads.get(date) ?? 0) });
  for (const m of money) {
    const day = days.get(vnDay(m.card.created_at));
    if (day) day.value += m.value;
  }
  for (const e of cash) {
    const day = days.get(vnDay(e.at));
    if (!day) continue;
    const row = methods.get(sourceOf(e))!;
    day.collected += e.amount;
    row.net += e.amount;
    if (e.kind === "refund") {
      day.refund -= e.amount;
      row.refunded -= e.amount;
    } else {
      // Cọc âm = sửa giảm cọc: trừ vào Tiền thu, không phải lượt thu.
      day[row.method] += e.amount;
      row.received += e.amount;
      if (e.amount > 0) row.count++;
    }
  }

  const used = new Map([...groupBy(cards, (c) => c.customer_id)].map(([id, list]) => [id, add(list.map((c) => c.deposit_used))]));
  const owing = money.filter((m) => m.due > 0);
  return {
    cur: totalsOf(from, to),
    prev: totalsOf(prev.from, prev.to),
    methods: [...methods.values()].sort((a, b) => Number(a.method === "deposit") - Number(b.method === "deposit") || b.net - a.net),
    days: [...days.values()],
    now: {
      due: add(owing.map((m) => m.due)), dueCards: owing.length,
      heldDeposit: add(depositors.map((k) => Math.max(k.deposit_amount - (used.get(k.id) ?? 0), 0))),
    },
  };
}
