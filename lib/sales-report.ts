/**
 * Báo cáo Sales (/cards/report, openspec `sales-report`) — hàm thuần, có test.
 * Ngày là `YYYY-MM-DD` theo UTC+7, kỳ = [from, to]. Đã đến / Mua theo lib/kpi.ts, tiền thẻ theo `cardMoney`.
 *  - Giá trị, Số thẻ, Voucher = thẻ TẠO trong kỳ (giá trị hiện tại của thẻ).
 *  - Bán thêm = dịch vụ bán thêm TRONG kỳ, kể cả trên thẻ kỳ trước; bỏ dịch vụ / thẻ đã hoàn (khớp trang Lịch sử).
 *  - Đã thu   = cọc trừ vào thẻ + khoản thu − hoàn, theo ngày có tiền. Hoa hồng = 0,5% Đã thu.
 *  - Công nợ  = số dư hiện tại của mọi thẻ, không theo kỳ.
 * Trang chỉ hiện số liệu tổng hợp, không có danh sách khách / thẻ (chủ dự án chốt 2026-12-17).
 */
import { cardMoney } from "./cards.ts";
import { groupBy } from "./group-by.ts";
import { arrivedIn, vnDay } from "./kpi.ts";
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
  scheduled_at: string;
  visit_status: string;
  sales: SalesPerson | null;
};

const TOTALS = ["arrived", "cards", "value", "upsale", "vouchers", "discount", "collected", "commission", "due", "dueCards"] as const;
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

  const cardsOf = groupBy(cards, (c) => c.who?.id ?? null);
  const visitsOf = groupBy(visits, (v) => v.sales?.id ?? null);
  const rowsOf = (a: string, b: string): SellerRow[] => {
    const within = (iso: string) => { const d = vnDay(iso); return d >= a && d <= b; };
    const paid = new Map(salesCommission(money, a, b).map((r) => [r.seller, r]));
    return [...people].map(([id, p]) => {
      const own = cardsOf.get(id) ?? [];
      const sold = own.filter((c) => within(c.created_at));
      const owing = own.map((c) => cardMoney(c).due).filter((due) => due > 0);
      const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
      return {
        id,
        name: p?.user_name ?? null,
        avatar_url: p?.avatar_url ?? null,
        arrived: (visitsOf.get(id) ?? []).filter((v) => arrivedIn(v, a, b)).length,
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

  return {
    cur: sellerTotals(sellers),
    prev: sellerTotals(rowsOf(input.prev.from, input.prev.to)),
    sellers,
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
