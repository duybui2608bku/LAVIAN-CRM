/**
 * Báo cáo Sales (/cards/report, openspec `sales-report`) — hàm thuần, có test.
 * Ngày là `YYYY-MM-DD` theo UTC+7, kỳ = [from, to]. Đã đến / Mua theo lib/kpi.ts, tiền thẻ theo `cardMoney`.
 *  - Giá trị, Số thẻ, Voucher = thẻ TẠO trong kỳ (giá trị hiện tại của thẻ).
 *  - Bán thêm = dịch vụ bán thêm TRONG kỳ, kể cả trên thẻ kỳ trước; bỏ dịch vụ / thẻ đã hoàn (khớp trang Lịch sử); `upsaleCards` = số thẻ có bán thêm đó.
 *  - Trung bình đơn = Giá trị / số khách có thẻ tạo trong kỳ (mỗi khách đếm 1 lần dù mua nhiều thẻ, kể cả mua của 2 Sales ở dòng Tổng).
 *  - Không mua = lịch "Đã đến không mua", cộng khách có hẹn mà tới nay chưa có thẻ (chủ dự án chốt 2026-12-26): kể cả lịch còn
 *    Chưa đến, trừ khách có cọc, trừ lịch hôm nay và hôm qua. Mỗi khách tính 1 lần, ở lịch gần nhất chưa huỷ / đổi.
 *  - Tỉ lệ chốt = Số thẻ / Khách có hẹn (`expected`) = Khách đến + khách không mua mà lịch còn Chưa đến.
 *  - Tỉ lệ mua ở bảng từng Sales = khách có thẻ tạo trong kỳ (`buyers`) / Khách đến (openspec sales-table-groups).
 *  - Đã thu   = cọc trừ vào thẻ + khoản thu − hoàn, theo ngày có tiền. Hoa hồng = 0,5% Đã thu.
 *  - Công nợ  = số dư hiện tại của mọi thẻ, không theo kỳ.
 * Trang chỉ hiện số liệu tổng hợp, không có danh sách khách / thẻ (chủ dự án chốt 2026-12-17).
 */
import { cardMoney, upsaleItems } from "./cards.ts";
import { addDays } from "./date-presets.ts";
import { groupBy } from "./group-by.ts";
import { arrivedIn, hasDeposit, isArrived, vnDay } from "./kpi.ts";
import { salesCommission } from "./reports.ts";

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

const TOTALS = ["arrived", "expected", "noPurchase", "cards", "buyers", "value", "upsale", "upsaleCards", "vouchers", "discount", "collected", "commission", "due", "dueCards"] as const;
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

  const money = cards.flatMap((c) => {
    const seller = c.who?.id ?? "";
    return [
      { at: c.created_at, amount: c.deposit_used, seller },
      ...c.payments.map((p) => ({ at: p.paid_at, amount: p.amount, seller })),
      ...(c.refund_amount && c.refunded_at ? [{ at: c.refunded_at, amount: -c.refund_amount, seller }] : []),
    ];
  });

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
    const paid = new Map(salesCommission(money, a, b).map((r) => [r.seller, r]));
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
        upsale: sum(upsales.flat().map((i) => i.price)),
        upsaleCards: upsales.length,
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
    .filter((r) => r.id || r.expected || r.cards || r.collected || r.due)
    .sort((x, y) => y.value - x.value || y.collected - x.collected);

  return {
    cur: totalsOf(sellers, from, to),
    prev: totalsOf(rowsOf(input.prev.from, input.prev.to), input.prev.from, input.prev.to),
    sellers,
    reasons: [...groupBy(visits.filter((v) => vnDay(v.scheduled_at) >= from && noPurchase(v)), (v) => v.no_purchase_reason ?? "none")]
      .map(([reason, vs]) => ({ reason, n: vs.length })).sort((x, y) => y.n - x.n),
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
