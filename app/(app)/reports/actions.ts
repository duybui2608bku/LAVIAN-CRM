"use server";

import { getSalesReport } from "@/app/(app)/cards/report/actions";
import type { SalesReportData } from "@/lib/sales-report";
import { bookingBreakdown, type BookingDetail } from "@/lib/telesales-report";
import { getTelesalesStaff } from "@/app/(app)/reports/telesales/actions";
import { getMasterReport } from "@/app/(app)/tour/report/actions";
import { canViewMasterReport, salesReportScope } from "@/lib/permissions";
import type { MasterReportData } from "@/lib/master-report";
import { requirePermission } from "@/lib/auth";
import { cardMoney } from "@/lib/cards";
import { normalizeError } from "@/lib/errors";
import { fetchFbAdsDaily, supaRange } from "@/lib/marketing";
import { buildDays, bySource, previousRange, rangeError, REPORT_SOURCES, salesCommission, type DayRow, type ReportSource } from "@/lib/reports";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { SHEET_ENABLED } from "@/lib/sheet-data";
import { createClient } from "@/lib/supabase/server";
import { cardSeller } from "@/lib/sales-report";
import { te } from "@/lib/errors/translate";

const MAX_DAYS = 366;
type Seller = { id: string; user_name: string; avatar_url: string | null } | null;
/** Người của thẻ — tính cho ai do `cardSeller` quyết định. */
type CardPeople = { seller: Seller; appointment: { sales: Seller } | null };
const PEOPLE = "seller:profiles!created_by(id, user_name, avatar_url), appointment:clinic_appointments(sales:profiles!sales_id(id, user_name, avatar_url))";

type Booked = BookingDetail & { scheduled_at: string; customer: { deposit_amount: number | null } | null };

export interface Report {
  /** Currency tài khoản ads (vd. "IDR"); null khi FB lỗi. */
  currency: string | null;
  /** Kỳ đang xem + kỳ liền trước cùng số ngày, tăng dần theo ngày. */
  rows: DayRow[];
  /** Hoa hồng Sales kỳ đang xem (0,5% tiền thực thu, theo Sales của thẻ — `cardSeller`); null = DB lỗi. */
  sales: (ReturnType<typeof salesCommission>[number] & { profile: Seller })[] | null;
  bookings?: ReturnType<typeof bookingBreakdown>;
  salesTeam?: Pick<SalesReportData, "cur" | "sellers">;
  salesError?: string;
  telesales?: Awaited<ReturnType<typeof getTelesalesStaff>>;
  master?: Pick<MasterReportData, "cur" | "masters">;
  masterError?: string;
  previous: { from: string; to: string };
  /** Nguồn "CRM": dữ liệu sheet cũ có trong kỳ nhưng không tính; null = nguồn khác / không có gì bị ẩn. */
  hidden: { customers: number; bookings: number; revenue: number } | null;
  errors: { fb?: string; db?: string };
  error?: string;
}

/** Dữ liệu sheet cũ trong kỳ mà nguồn "CRM" bỏ qua. */
async function hiddenSheet(db: Awaited<ReturnType<typeof createClient>>, range: ReturnType<typeof supaRange>): Promise<Report["hidden"]> {
  const count = async (table: "customers" | "clinic_appointments") => {
    const { count: n, error } = await db.from(table).select("id", { count: "exact", head: true })
      .is("deleted_at", null).not("sheet_ref", "is", null).gte("created_at", range.start).lt("created_at", range.end);
    if (error) throw error;
    return n ?? 0;
  };
  const [customers, bookings, paid] = await Promise.all([
    count("customers"),
    count("clinic_appointments"),
    fetchAll<{ amount: number }>((a, b) => db.from("treatment_card_payments")
      .select("amount, card:treatment_cards!inner(id)").is("card.cancelled_at", null).not("card.sheet_ref", "is", null)
      .gte("paid_at", range.start).lt("paid_at", range.end).order("id").range(a, b)),
  ]);
  const revenue = paid.reduce((s, p) => s + p.amount, 0);
  return customers || bookings || revenue ? { customers, bookings, revenue } : null;
}

/** Số từng ngày của [start, to]: quảng cáo + CRM. `current` = ngày đầu kỳ đang xem. Nguồn nào lỗi thì cột đó null, câu báo ở `errors`. */
async function loadDaily(supabase: Awaited<ReturnType<typeof createClient>>, start: string, to: string, source: ReportSource, current = start) {
  const by = <Q,>(q: Q, col?: string) => bySource(q, source, col);
  const range = supaRange(start, to);
  const [fb, customers, booked, visits, cards, payments, refunds] = await Promise.allSettled([
    fetchFbAdsDaily(start, to),
    fetchAll<{ created_at: string }>((a, b) =>
      by(supabase
        .from("customers")
        .select("created_at")
        .is("deleted_at", null)
        .gte("created_at", range.start)
        .lt("created_at", range.end))
        .order("id") // khoá duy nhất: hơn 1.000 khách thì các lô không trùng / sót dòng
        .range(a, b),
    ),
    // Đặt lịch = lịch hẹn tạo trong kỳ (lib/kpi.ts).
    fetchAll<Booked>((a, b) =>
      by(supabase
        .from("clinic_appointments")
        .select("created_at, scheduled_at, customer:customers(created_at, source, deposit_amount)")
        .is("deleted_at", null)
        .gte("created_at", range.start)
        .lt("created_at", range.end))
        .order("id")
        .range(a, b)
        .overrideTypes<Booked[], { merge: false }>(),
    ),
    // Lịch có ngày hẹn trong kỳ: Đã đến, Huỷ / Đổi lịch, Không đến.
    fetchAll<{ scheduled_at: string; created_at: string; visit_status: string }>((a, b) =>
      by(supabase
        .from("clinic_appointments")
        .select("scheduled_at, created_at, visit_status")
        .is("deleted_at", null)
        .gte("scheduled_at", range.start)
        .lt("scheduled_at", range.end))
        .order("id")
        .range(a, b),
    ),
    // Mua, Doanh thu = số thẻ, giá trị thẻ chưa huỷ tạo trong kỳ. Thực thu = tiền thu ở thẻ (cọc trừ vào thẻ + các lần thu). Kèm Sales của thẻ (hoa hồng).
    fetchAll((a, b) =>
      by(supabase
        .from("treatment_cards")
        .select(`created_at, deposit_used, voucher_amount, refund_amount, items:treatment_card_items(price, refund_amount), payments:treatment_card_payments(amount), ${PEOPLE}`)
        .is("cancelled_at", null)
        .gte("created_at", range.start)
        .lt("created_at", range.end))
        .order("id")
        .range(a, b),
    ),
    fetchAll((a, b) =>
      by(supabase
        .from("treatment_card_payments")
        .select(`paid_at, amount, card:treatment_cards!inner(cancelled_at, sheet_ref, ${PEOPLE})`)
        .is("card.cancelled_at", null)
        .gte("paid_at", range.start)
        .lt("paid_at", range.end), "card.sheet_ref")
        .order("id")
        .range(a, b),
    ),
    // Hoàn cả thẻ: trừ thực thu vào ngày hoàn.
    fetchAll((a, b) =>
      by(supabase
        .from("treatment_cards")
        .select(`refunded_at, refund_amount, ${PEOPLE}`)
        .is("cancelled_at", null)
        .gt("refund_amount", 0)
        .gte("refunded_at", range.start)
        .lt("refunded_at", range.end))
        .order("id")
        .range(a, b),
    ),
  ]);

  const errors: Report["errors"] = {};
  if (fb.status === "rejected") errors.fb = normalizeError(fb.reason).message;
  const dbError = [customers, booked, visits, cards, payments, refunds].find((r) => r.status === "rejected");
  if (dbError) errors.db = normalizeError(dbError.reason).message;

  // Join many-to-one trả object (kiểu suy ra của supabase-js là mảng).
  const sellers = new Map<string, NonNullable<Seller>>();
  const sellerId = (card: CardPeople) => {
    const person = cardSeller(card);
    if (person) sellers.set(person.id, person);
    return person?.id ?? "";
  };
  const money = cards.status === "fulfilled" && payments.status === "fulfilled" && refunds.status === "fulfilled" ? [
    ...(cards.value as unknown as (CardPeople & { created_at: string; deposit_used: number })[])
      .filter((c) => c.deposit_used > 0)
      .map((c) => ({ at: c.created_at, amount: c.deposit_used, seller: sellerId(c) })),
    ...(payments.value as unknown as { paid_at: string; amount: number; card: CardPeople & { sheet_ref: string | null } }[])
      .map((p) => ({ at: p.paid_at, amount: p.amount, seller: sellerId(p.card), sheet: !!p.card.sheet_ref })),
    ...(refunds.value as unknown as (CardPeople & { refunded_at: string; refund_amount: number })[])
      .map((c) => ({ at: c.refunded_at, amount: -c.refund_amount, seller: sellerId(c) })),
  ] : null;
  const rows = buildDays(start, to, {
    fb: fb.status === "fulfilled" ? fb.value.days : null,
    customers: customers.status === "fulfilled" ? customers.value : null,
    appointments: booked.status === "fulfilled" ? booked.value : null,
    visits: visits.status === "fulfilled" ? visits.value : null,
    purchases: cards.status === "fulfilled"
      ? (cards.value as unknown as (Parameters<typeof cardMoney>[0] & { created_at: string })[]).map((c) => ({ created_at: c.created_at, value: cardMoney(c).value }))
      : null,
    money,
  }, Date.now(), current);
  return {
    rows, errors, money, sellers,
    currency: fb.status === "fulfilled" ? fb.value.currency : null,
    booked: booked.status === "fulfilled" ? booked.value : null,
  };
}

export type Trend = Pick<Report, "rows" | "currency" | "errors" | "error">;

/** Số từng ngày cho biểu đồ Theo ngày khi xem kỳ khác kỳ của trang. */
export async function getTrend(from: string, to: string, source: ReportSource = "all"): Promise<Trend> {
  await requirePermission("reports.view");
  if (!REPORT_SOURCES.includes(source)) source = "all";
  const badRange = rangeError(from, to, MAX_DAYS);
  if (badRange) return { rows: [], currency: null, errors: {}, error: await te(...badRange) };
  const { rows, currency, errors } = await loadDaily(await createClient(), from, to, source);
  return { rows, currency, errors };
}

/** Báo cáo theo khoảng ngày VN `YYYY-MM-DD` (kèm kỳ trước để so sánh). */
export async function getReport(from: string, to: string, source: ReportSource = "all"): Promise<Report> {
  const me = await requirePermission("reports.view");
  if (!REPORT_SOURCES.includes(source)) source = "all";
  const badRange = rangeError(from, to, MAX_DAYS);
  const error = badRange ? await te(...badRange) : null;
  const previous = error ? { from, to } : previousRange(from, to);
  const report: Report = { currency: null, rows: [], sales: null, previous, hidden: null, errors: {} };
  if (error) return { ...report, error };

  const supabase = await createClient();
  const [daily, [hidden, master, telesales, team]] = await Promise.all([
    loadDaily(supabase, previous.from, to, source, from),
    Promise.allSettled([
      SHEET_ENABLED && source === "crm" ? hiddenSheet(supabase, supaRange(from, to)) : null,
      source !== "sheet" && canViewMasterReport(me) ? getMasterReport(from, to) : null,
      me.permissions.includes("telesales.view") ? getTelesalesStaff(from, to, source) : null,
      source !== "sheet" && me.permissions.includes("cards.view") && salesReportScope(me) === "team"
        ? getSalesReport(from, to) : null,
    ]),
  ]);
  const { money, sellers } = daily;
  report.rows = daily.rows;
  report.currency = daily.currency;
  report.errors = daily.errors;

  if (daily.booked) report.bookings = bookingBreakdown(daily.booked, from, to);
  if (team.status === "rejected") report.salesError = normalizeError(team.reason).message;
  else if (team.value?.data) {
    const { cur, sellers } = team.value.data;
    report.salesTeam = { cur, sellers };
  } else if (team.value?.error) report.salesError = team.value.error;

  if (telesales.status === "rejected") {
    report.telesales = { staff: [], period: { from, to }, error: normalizeError(telesales.reason).message };
  } else if (telesales.value) report.telesales = telesales.value;

  if (master.status === "rejected") report.masterError = normalizeError(master.reason).message;
  else if (master.value?.data) {
    const { cur, masters } = master.value.data;
    report.master = { cur, masters };
  } else if (master.value?.error) report.masterError = master.value.error;

  if (hidden.status === "fulfilled") report.hidden = hidden.value;
  else report.errors.db ??= normalizeError(hidden.reason).message;

  // Tiền thẻ sheet cũ không có người bán trên CRM → không tính hoa hồng.
  if (!report.salesTeam) report.sales = money && salesCommission(money.filter((m) => !("sheet" in m && m.sheet)), from, to)
    .map((row) => ({ ...row, profile: sellers.get(row.seller) ?? null }));
  return report;
}
