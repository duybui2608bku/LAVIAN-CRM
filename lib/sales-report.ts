/**
 * Báo cáo Sales (/cards/report, openspec `sales-report`) — hàm thuần, có test.
 * Ngày là `YYYY-MM-DD` theo UTC+7, kỳ = [from, to]. Đã đến / Mua theo lib/kpi.ts, tiền thẻ theo `cardMoney`.
 *  - Giá trị, Số thẻ, Voucher = thẻ TẠO trong kỳ (giá trị hiện tại của thẻ).
 *  - Bán thêm = dịch vụ bán thêm TRONG kỳ, kể cả trên thẻ kỳ trước; bỏ dịch vụ / thẻ đã hoàn (khớp trang Lịch sử).
 *  - Đã thu   = cọc trừ vào thẻ + khoản thu − hoàn, theo ngày có tiền. Hoa hồng = 5% Đã thu.
 *  - Công nợ  = số dư hiện tại của mọi thẻ, không theo kỳ.
 */
import { cardMoney } from "./cards.ts";
import { arrivedIn, vnDay } from "./kpi.ts";
import { salesCommission } from "./reports.ts";

/**
 * Thẻ tính cho ai (chủ dự án chốt 2026-12-17): Sales trên lịch bán thẻ; không có lịch / lịch không có Sales → người tạo thẻ.
 * Dùng cho mọi chỗ tính doanh số, công nợ, hoa hồng Sales.
 */
export const cardSeller = <P>(card: { seller: P | null; appointment: { sales: P | null } | null }): P | null =>
  card.appointment?.sales ?? card.seller;

export type SalesPerson = { id: string; user_name: string | null; avatar_url: string | null };
type Customer = { id: string; full_name: string; phone: string | null };

export type SalesCard = {
  id: string;
  code: string;
  created_at: string;
  deposit_used: number;
  voucher_amount: number;
  refund_amount: number | null;
  refunded_at: string | null;
  seller: SalesPerson | null;
  appointment: { sales: SalesPerson | null } | null;
  customer: Customer | null;
  items: { price: number; refund_amount: number | null; is_upsale: boolean; created_at: string }[];
  payments: { amount: number; paid_at: string }[];
};

export type SalesVisit = {
  scheduled_at: string;
  visit_status: string;
  sales: SalesPerson | null;
  customer: Customer & { deleted_at: string | null };
};

const TOTALS = ["arrived", "cards", "value", "upsale", "vouchers", "discount", "collected", "commission", "due", "dueCards"] as const;
export type SalesTotals = Record<(typeof TOTALS)[number], number>;
export type SellerRow = SalesTotals & {
  /** null = thẻ / lịch chưa gán được cho ai. */
  id: string | null;
  name: string | null;
  avatar_url: string | null;
};
export type DebtRow = { id: string; code: string; customer: Customer | null; seller: string | null; date: string; days: number; value: number; due: number };
export type MissedRow = { customer: Customer; seller: string | null; date: string };

export type SalesReportData = {
  cur: SalesTotals;
  prev: SalesTotals;
  sellers: SellerRow[];
  /** Thẻ còn nợ, nợ lâu nhất lên đầu. */
  debts: DebtRow[];
  /** Khách đã đến trong kỳ mà chưa có thẻ nào (mỗi khách 1 dòng, lần đến gần nhất). */
  missed: MissedRow[];
  /** Lịch trong kỳ đã qua ngày mà còn Chưa đến → tỉ lệ chốt chưa đúng. */
  overdue: number;
};

export function buildSalesReport(input: {
  from: string;
  to: string;
  prev: { from: string; to: string };
  today: string;
  /** Mọi thẻ CRM chưa huỷ. */
  cards: readonly SalesCard[];
  /** Lịch có ngày hẹn trong 2 kỳ. */
  visits: readonly SalesVisit[];
  /** Sales đang làm: luôn có dòng dù kỳ này chưa bán. */
  staff: readonly SalesPerson[];
  /** Chỉ tính cho 1 người (Sales xem số của mình); null = cả team. */
  only: string | null;
}): SalesReportData {
  const { from, to, today, only } = input;
  const mine = (p: SalesPerson | null) => only == null || p?.id === only;
  const cards = input.cards.map((c) => ({ ...c, who: cardSeller(c) })).filter((c) => mine(c.who));
  const visits = input.visits.filter((v) => mine(v.sales));

  const people = new Map<string | null, SalesPerson | null>();
  for (const p of [...input.staff.filter(mine), ...cards.map((c) => c.who), ...visits.map((v) => v.sales)]) people.set(p?.id ?? null, p);

  const money = cards.flatMap((c) => {
    const seller = c.who?.id ?? "";
    return [
      { at: c.created_at, amount: c.deposit_used, seller },
      ...c.payments.map((p) => ({ at: p.paid_at, amount: p.amount, seller })),
      ...(c.refund_amount && c.refunded_at ? [{ at: c.refunded_at, amount: -c.refund_amount, seller }] : []),
    ];
  });

  const rowsOf = (a: string, b: string): SellerRow[] => {
    const within = (iso: string) => { const d = vnDay(iso); return d >= a && d <= b; };
    const paid = new Map(salesCommission(money, a, b).map((r) => [r.seller, r]));
    return [...people].map(([id, p]) => {
      const own = cards.filter((c) => (c.who?.id ?? null) === id);
      const sold = own.filter((c) => within(c.created_at));
      const owing = own.map((c) => cardMoney(c).due).filter((due) => due > 0);
      const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
      return {
        id,
        name: p?.user_name ?? null,
        avatar_url: p?.avatar_url ?? null,
        arrived: visits.filter((v) => (v.sales?.id ?? null) === id && arrivedIn(v, a, b)).length,
        cards: sold.length,
        value: sum(sold.map((c) => cardMoney(c).value)),
        upsale: sum(own.filter((c) => c.refund_amount == null).flatMap((c) =>
          c.items.filter((i) => i.is_upsale && i.refund_amount == null && within(i.created_at)).map((i) => i.price))),
        vouchers: sold.filter((c) => c.voucher_amount > 0).length,
        discount: sum(sold.map((c) => c.voucher_amount)),
        collected: paid.get(id ?? "")?.collected ?? 0,
        commission: paid.get(id ?? "")?.commission ?? 0,
        due: sum(owing),
        dueCards: owing.length,
      };
    });
  };

  const sellers = rowsOf(from, to)
    // "Chưa gán" chỉ hiện khi kỳ này có số.
    .filter((r) => r.id || r.arrived || r.cards || r.collected || r.due)
    .sort((x, y) => y.value - x.value || y.collected - x.collected);

  const buyers = new Set(input.cards.map((c) => c.customer?.id));
  const missed = new Map<string, MissedRow>();
  for (const v of [...visits].sort((x, y) => y.scheduled_at.localeCompare(x.scheduled_at))) {
    if (!arrivedIn(v, from, to) || v.customer.deleted_at || buyers.has(v.customer.id) || missed.has(v.customer.id)) continue;
    const { id, full_name, phone } = v.customer;
    missed.set(id, { customer: { id, full_name, phone }, seller: v.sales?.user_name ?? null, date: vnDay(v.scheduled_at) });
  }

  const debts = cards.flatMap((c): DebtRow[] => {
    const { value, due } = cardMoney(c);
    if (due <= 0) return [];
    const date = vnDay(c.created_at);
    const days = Math.round((Date.parse(today) - Date.parse(date)) / 86_400_000);
    return [{ id: c.id, code: c.code, customer: c.customer, seller: c.who?.user_name ?? null, date, days, value, due }];
  }).sort((x, y) => y.days - x.days || y.due - x.due);

  return {
    cur: sellerTotals(sellers),
    prev: sellerTotals(rowsOf(input.prev.from, input.prev.to)),
    sellers,
    debts,
    missed: [...missed.values()],
    // Lịch chưa đến thường chưa có Sales → đếm cả team, kể cả khi Sales xem số của mình.
    overdue: input.visits.filter((v) => {
      const day = vnDay(v.scheduled_at);
      return v.visit_status === "waiting" && day >= from && day <= to && day < today;
    }).length,
  };
}

/** Tổng các dòng Sales (thẻ số + dòng Tổng của bảng). */
const sellerTotals = (rows: readonly SellerRow[]) =>
  Object.fromEntries(TOTALS.map((k) => [k, rows.reduce((s, r) => s + r[k], 0)])) as SalesTotals;
