/**
 * Báo cáo Sales (/cards/report, openspec `sales-report`) — hàm thuần, có test.
 * Ngày là `YYYY-MM-DD` theo UTC+7, kỳ = [from, to]. Đã đến / Mua theo lib/kpi.ts, tiền thẻ theo `cardMoney`.
 *  - Doanh số (`value`), Doanh thu (`paid`), Công nợ kỳ này (`debt`), Số thẻ, Voucher = thẻ TẠO trong kỳ (số hiện tại của thẻ).
 *  - Bán thêm = dịch vụ bán thêm TRONG kỳ, kể cả trên thẻ kỳ trước; bỏ dịch vụ / thẻ đã hoàn (khớp trang Lịch sử); `upsaleCards` = số thẻ có bán thêm đó.
 *  - Trung bình đơn = Doanh số / số khách có thẻ tạo trong kỳ (mỗi khách đếm 1 lần dù mua nhiều thẻ, kể cả mua của 2 Sales ở dòng Tổng).
 *  - Không mua = lịch "Đã đến không mua", cộng khách có hẹn mà tới nay chưa có thẻ (chủ dự án chốt 2026-12-26): kể cả lịch còn
 *    Chưa đến, trừ khách có cọc, trừ lịch hôm nay và hôm qua. Mỗi khách tính 1 lần, ở lịch gần nhất chưa huỷ / đổi.
 *  - Tỉ lệ chốt = Số thẻ / Khách có hẹn (`expected`) = Khách đến + khách không mua mà lịch còn Chưa đến.
 *  - Tỉ lệ mua ở bảng từng Sales = khách có thẻ tạo trong kỳ (`buyers`) / Khách đến (openspec sales-table-groups).
 *  - Thực thu (`collected`) = cọc theo ngày nhận + khoản thu − hoàn (lib/cash.ts). Cọc tính cho Sales của thẻ đã trừ cọc, chưa trừ vào thẻ nào → "Chưa gán".
 *  - Hoa hồng = 0,5% tiền thu ở thẻ, cọc tính vào ngày bán thẻ (không theo Thực thu).
 *  - Công nợ hiện tại (`due`) = số dư của mọi thẻ, không theo kỳ.
 * Trang chỉ hiện số liệu tổng hợp, không có danh sách khách / thẻ (chủ dự án chốt 2026-12-17).
 */
import { cardMoney, paidOf, upsaleItems } from "./cards.ts";
import { cardCash, cashOf, type Deposit } from "./cash.ts";
import { addDays } from "./date-presets.ts";
import { groupBy } from "./group-by.ts";
import { arrivedIn, hasDeposit, isArrived, vnDay } from "./kpi.ts";
import { cashBySeller, salesCommission } from "./reports.ts";

/**
 * Thẻ tính cho ai (chủ dự án chốt 2026-12-17): Sales trên lịch bán thẻ; không có lịch / lịch không có Sales → người tạo thẻ.
 * Dùng cho mọi chỗ tính doanh số, công nợ, hoa hồng Sales.
 */
export const cardSeller = <P>(card: { seller: P | null; appointment: { sales: P | null } | null }): P | null =>
  card.appointment?.sales ?? card.seller;

export type SalesPerson = { id: string; user_name: string | null; avatar_url: string | null };

export type SalesCard = {
  id: string;
  code: string;
  customer_id: string;
  created_at: string;
  deposit_used: number;
  voucher_amount: number;
  refund_amount: number | null;
  refunded_at: string | null;
  seller: SalesPerson | null;
  appointment: { sales: SalesPerson | null } | null;
  items: { price: number; refund_amount: number | null; is_upsale: boolean; created_at: string }[];
  payments: { amount: number; paid_at: string }[];
};

export type SalesVisit = {
  customer_id: string;
  customer: { deposit_amount: number | null } | null;
  scheduled_at: string;
  visit_status: string;
  no_purchase_reason?: string | null;
  sales: SalesPerson | null;
};

const TOTALS = ["arrived", "expected", "noPurchase", "cards", "buyers", "value", "paid", "debt", "upsale", "upsaleCards", "vouchers", "discount", "collected", "commission", "due", "dueCards"] as const;
export type SalesTotals = Record<(typeof TOTALS)[number], number>;
export type SellerRow = SalesTotals & {
  /** null = thẻ / lịch chưa gán được cho ai. */
  id: string | null;
  name: string | null;
  avatar_url: string | null;
};

export type SalesReportData = {
  cur: SalesTotals;
  prev: SalesTotals;
  sellers: SellerRow[];
  /** Lý do khách không mua trong kỳ, nhiều nhất trước; "none" = chưa ghi lý do. */
  reasons: { reason: string; n: number }[];
};

export function buildSalesReport(input: {
  from: string;
  to: string;
  prev: { from: string; to: string };
  today: string;
  /** Mọi thẻ CRM chưa huỷ. */
  cards: readonly SalesCard[];
  /** Sổ cọc; null = chưa chạy migration. */
  deposits: readonly Deposit[] | null;
  /** Lịch có ngày hẹn từ đầu kỳ trước trở đi, gồm cả lịch sau kỳ (để biết khách còn hẹn nữa không). */
  visits: readonly SalesVisit[];
  /** Khách đã mua thẻ ở dữ liệu sheet cũ: không tính là không mua. */
  oldBuyers?: ReadonlySet<string>;
  /** Sales đang làm: luôn có dòng dù kỳ này chưa bán. */
  staff: readonly SalesPerson[];
  /** Chỉ tính cho 1 người (Sales xem số của mình); null = cả team. */
  only: string | null;
}): SalesReportData {
  const { from, to, today, only } = input;
  const mine = (p: SalesPerson | null) => only == null || p?.id === only;
  const cards = input.cards.map((c) => ({ ...c, who: cardSeller(c) })).filter((c) => mine(c.who));
  const visits = input.visits.filter((v) => mine(v.sales) && vnDay(v.scheduled_at) <= to);

  const bought = new Set([...input.cards.map((c) => c.customer_id), ...(input.oldBuyers ?? [])]);
  const lastVisit = new Map<string, SalesVisit>();
  for (const v of input.visits) {
    if (v.visit_status === "cancelled" || v.visit_status === "rescheduled") continue;
    const last = lastVisit.get(v.customer_id);
    if (!last || Date.parse(v.scheduled_at) > Date.parse(last.scheduled_at)) lastVisit.set(v.customer_id, v);
  }
  const settled = addDays(today, -2);
  const noPurchase = (v: SalesVisit) => v.visit_status === "no_purchase" || (lastVisit.get(v.customer_id) === v
    && vnDay(v.scheduled_at) <= settled && !bought.has(v.customer_id) && !hasDeposit(v.customer?.deposit_amount));

  const people = new Map<string | null, SalesPerson | null>();
  for (const p of [...input.staff.filter(mine), ...cards.map((c) => c.who), ...visits.map((v) => v.sales)]) people.set(p?.id ?? null, p);

  const bySeller = <E extends { card: SalesCard | null }>(entries: E[]) => entries
    .map((e) => ({ ...e, who: e.card && cardSeller(e.card) })).filter((e) => mine(e.who)).map((e) => ({ ...e, seller: e.who?.id ?? "" }));
  const money = bySeller(cardCash(input.cards));
  const cash = bySeller(cashOf(input.cards, input.deposits));
  // Cọc chưa thuộc thẻ nào vẫn cần dòng "Chưa gán" để dòng Tổng đủ tiền.
  if (cash.some((e) => !e.seller) && !people.has(null)) people.set(null, null);

  const cardsOf = groupBy(cards, (c) => c.who?.id ?? null);
  const visitsOf = groupBy(visits, (v) => v.sales?.id ?? null);
  const buyers = (xs: readonly SalesCard[]) => new Set(xs.map((c) => c.customer_id)).size;
  // Khách mua của 2 Sales có mặt ở 2 dòng → dòng Tổng đếm lại, không cộng.
  const totalsOf = (rows: readonly SellerRow[], a: string, b: string): SalesTotals => ({
    ...sellerTotals(rows),
    buyers: buyers(cards.filter((c) => { const d = vnDay(c.created_at); return d >= a && d <= b; })),
  });
  const rowsOf = (a: string, b: string): SellerRow[] => {
    const within = (iso: string) => { const d = vnDay(iso); return d >= a && d <= b; };
    const commission = salesCommission(money, a, b);
    const received = cashBySeller(cash, a, b);
    return [...people].map(([id, p]) => {
      const own = cardsOf.get(id) ?? [];
      const sold = own.filter((c) => within(c.created_at));
      const booked = (visitsOf.get(id) ?? []).filter((v) => within(v.scheduled_at));
      const came = booked.filter((v) => arrivedIn(v, a, b));
      const lost = booked.filter(noPurchase);
      const owing = own.map((c) => cardMoney(c).due).filter((due) => due > 0);
      const upsales = own.map((c) => upsaleItems(c).filter((i) => within(i.created_at))).filter((items) => items.length);
      const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
      return {
        id,
        name: p?.user_name ?? null,
        avatar_url: p?.avatar_url ?? null,
        arrived: came.length,
        expected: came.length + lost.filter((v) => !isArrived(v.visit_status)).length,
        noPurchase: lost.length,
        cards: sold.length,
        buyers: buyers(sold),
        value: sum(sold.map((c) => cardMoney(c).value)),
        paid: sum(sold.map((c) => paidOf(cardMoney(c)))),
        debt: sum(sold.map((c) => Math.max(cardMoney(c).due, 0))),
        upsale: sum(upsales.flat().map((i) => i.price)),
        upsaleCards: upsales.length,
        vouchers: sold.filter((c) => c.voucher_amount > 0).length,
        discount: sum(sold.map((c) => c.voucher_amount)),
        collected: received.get(id ?? "") ?? 0,
        commission: commission.get(id ?? "") ?? 0,
        due: sum(owing),
        dueCards: owing.length,
      };
    });
  };

  const sellers = rowsOf(from, to)
    // "Chưa gán" chỉ hiện khi kỳ này có số.
    .filter((r) => r.id || r.expected || r.cards || r.collected || r.due)
    .sort((x, y) => y.value - x.value || y.collected - x.collected);

  return {
    cur: totalsOf(sellers, from, to),
    prev: totalsOf(rowsOf(input.prev.from, input.prev.to), input.prev.from, input.prev.to),
    sellers,
    reasons: [...groupBy(visits.filter((v) => vnDay(v.scheduled_at) >= from && noPurchase(v)), (v) => v.no_purchase_reason ?? "none")]
      .map(([reason, vs]) => ({ reason, n: vs.length })).sort((x, y) => y.n - x.n),
  };
}

/** Tổng các dòng Sales (thẻ số + dòng Tổng của bảng). */
const sellerTotals = (rows: readonly SellerRow[]) =>
  Object.fromEntries(TOTALS.map((k) => [k, rows.reduce((s, r) => s + r[k], 0)])) as SalesTotals;
