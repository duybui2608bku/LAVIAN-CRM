"use server";

import { z } from "zod";

import { getSalesReport } from "@/app/(app)/cards/report/actions";
import type { SalesReportData } from "@/lib/sales-report";
import { bookingBreakdown, type BookingDetail } from "@/lib/telesales-report";
import { getTelesalesStaff } from "@/app/(app)/reports/telesales/actions";
import { getMasterReport } from "@/app/(app)/tour/report/actions";
import { canViewMasterReport, salesReportScope } from "@/lib/permissions";
import type { MasterReportData } from "@/lib/master-report";
import { requireAdmin, requirePermission } from "@/lib/auth";
import { cardMoney, vnToday } from "@/lib/cards";
import { depositCard, receivedCash, type CashEntry } from "@/lib/cash";
import { loadDeposits } from "@/lib/deposits";
import { normalizeError } from "@/lib/errors";
import { dayInRange } from "@/lib/kpi";
import { fetchFbAdsDaily, supaRange } from "@/lib/marketing";
import { countLevels } from "@/lib/ratings";
import { isKpi, KPI_KEYS, monthEnd, monthOf, type KpiKey, type KpiRow } from "@/lib/report-kpi";
import { buildDays, bySource, previousRange, rangeError, REPORT_SOURCES, cashBySeller, type DayRow, type ReportSource } from "@/lib/reports";
import { createAdminClient } from "@/lib/supabase/admin";
import { soldAppointmentIds } from "@/lib/sold-appointments";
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

type Booked = BookingDetail & { customer: { created_at: string; deposit_amount: number | null } | null };

type CashRow = CashEntry & { seller: string; sheet: boolean };

type Visit = { id: string; created_at: string; scheduled_at: string; visit_status: string };

export interface Report {
  /** Currency tài khoản ads (vd. "IDR"); null khi FB lỗi. */
  currency: string | null;
  /** Kỳ đang xem + kỳ liền trước cùng số ngày, tăng dần theo ngày. */
  rows: DayRow[];
  /** Thực thu kỳ đang xem theo Sales của thẻ (`cardSeller`), nhiều nhất trước; null = DB lỗi. */
  sales: { seller: string; collected: number; profile: Seller }[] | null;
  bookings?: ReturnType<typeof bookingBreakdown>;
  salesTeam?: Pick<SalesReportData, "cur" | "sellers">;
  salesError?: string;
  telesales?: Awaited<ReturnType<typeof getTelesalesStaff>>;
  master?: Pick<MasterReportData, "cur" | "masters" | "reviews">;
  masterError?: string;
  /** Mọi dòng KPI đã đặt; null = chưa đọc được (vd. chưa chạy migration `report_kpis`). */
  kpis: KpiRow[] | null;
  /** Doanh số từ ngày 1 tới `asOf` của tháng chứa ngày cuối kỳ (tháng này thì tới hôm nay). */
  month: { asOf: string; revenue: number | null };
  /** Đánh giá của khách trong kỳ (link /review + nguồn ngoài); null = DB lỗi. */
  reviews: ReturnType<typeof countLevels> | null;
  /** Thẻ hoàn tiền trong kỳ. */
  refunds: { count: number; amount: number } | null;
  /** Nguồn "CRM": dữ liệu sheet cũ có trong kỳ nhưng không tính; null = nguồn khác / không có gì bị ẩn. */
  hidden: { customers: number; bookings: number; revenue: number } | null;
  errors: { fb?: string; db?: string; kpi?: string };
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

type Db = Awaited<ReturnType<typeof createClient>>;

/** Doanh số (giá trị thẻ chưa huỷ) từ ngày 1 của tháng tới `asOf`. */
async function monthRevenue(db: Db, asOf: string, source: ReportSource) {
  const range = supaRange(monthOf(asOf), asOf);
  const cards = await fetchAll<Parameters<typeof cardMoney>[0]>((a, b) => bySource(db.from("treatment_cards")
    .select("deposit_used, voucher_amount, refund_amount, items:treatment_card_items(price, refund_amount), payments:treatment_card_payments(amount)")
    .is("cancelled_at", null).gte("created_at", range.start).lt("created_at", range.end), source)
    .order("id").range(a, b));
  return cards.reduce((sum, c) => sum + cardMoney(c).value, 0);
}

/** Admin client: RLS chỉ cho quản trị viên đọc đánh giá; người xem Báo cáo chỉ nhận số đếm. */
async function loadReviews(from: string, to: string) {
  const db = createAdminClient();
  const range = supaRange(from, to);
  const [own, external] = await Promise.all([
    fetchAll<{ sales_stars: number; master_stars: number; place_stars: number }>((a, b) => db.from("ratings")
      .select("sales_stars, master_stars, place_stars").gte("created_at", range.start).lt("created_at", range.end).order("id").range(a, b)),
    fetchAll<{ stars: number }>((a, b) => db.from("external_reviews")
      .select("stars").gte("reviewed_on", from).lte("reviewed_on", to).order("id").range(a, b)),
  ]);
  return countLevels([...own.map((r) => (r.sales_stars + r.master_stars + r.place_stars) / 3), ...external.map((r) => r.stars)]);
}

const kpiSchema = z.object({
  month: z.iso.date().refine((d) => d.endsWith("-01")),
  targets: z.array(z.object({ metric: z.string().refine(isKpi), target: z.number().positive().max(1e13).nullable() })).min(1).max(KPI_KEYS.length),
});

/** Đặt KPI của 1 tháng: chỉ gửi chỉ số vừa đổi. `target` null = thôi đặt từ tháng đó. */
export async function saveKpis(month: string, targets: { metric: KpiKey; target: number | null }[]): Promise<{ error?: string }> {
  try {
    await requireAdmin();
    const input = kpiSchema.parse({ month, targets });
    const updated_at = new Date().toISOString();
    const { error } = await (await createClient()).from("report_kpis")
      .upsert(input.targets.map((k) => ({ ...k, month: input.month, updated_at })), { onConflict: "month,metric" });
    if (error) throw error;
    return {};
  } catch (e) {
    return { error: normalizeError(e).message };
  }
}

/** Số từng ngày của [start, to]: quảng cáo + CRM. `current` = ngày đầu kỳ đang xem. Nguồn nào lỗi thì cột đó null, câu báo ở `errors`. */
async function loadDaily(supabase: Awaited<ReturnType<typeof createClient>>, start: string, to: string, source: ReportSource, current = start) {
  const by = <Q,>(q: Q, col?: string) => bySource(q, source, col);
  const range = supaRange(start, to);
  const [fb, customers, booked, visits, cards, payments, refunds, deposits, sold] = await Promise.allSettled([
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
        .select("created_at, customer:customers(created_at, source, deposit_amount)")
        .is("deleted_at", null)
        .gte("created_at", range.start)
        .lt("created_at", range.end))
        .order("id")
        .range(a, b)
        .overrideTypes<Booked[], { merge: false }>(),
    ),
    // Lịch có ngày hẹn trong kỳ: Lịch hẹn, Lịch hẹn mới, Đã đến, Mua, Huỷ, Đổi lịch, Không đến.
    fetchAll<Visit>((a, b) =>
      by(supabase
        .from("clinic_appointments")
        .select("id, created_at, scheduled_at, visit_status")
        .is("deleted_at", null)
        .gte("scheduled_at", range.start)
        .lt("scheduled_at", range.end))
        .order("id")
        .range(a, b),
    ),
    // Doanh số, Doanh thu, Công nợ, trung bình đơn: thẻ chưa huỷ tạo trong kỳ. Thực thu: khoản thu, hoàn, sổ cọc bên dưới (lib/cash.ts). Kèm Sales của thẻ.
    fetchAll((a, b) =>
      by(supabase
        .from("treatment_cards")
        .select(`created_at, sheet_ref, deposit_used, voucher_amount, refund_amount, items:treatment_card_items(price, refund_amount), payments:treatment_card_payments(amount), ${PEOPLE}`)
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
        .select(`refunded_at, refund_amount, sheet_ref, ${PEOPLE}`)
        .is("cancelled_at", null)
        .gt("refund_amount", 0)
        .gte("refunded_at", range.start)
        .lt("refunded_at", range.end))
        .order("id")
        .range(a, b),
    ),
    loadDeposits<{ cards: (CardPeople & { created_at: string; cancelled_at: string | null; deposit_used: number })[] }>(supabase, {
      customer: `cards:treatment_cards(created_at, cancelled_at, deposit_used, ${PEOPLE})`, source, range,
    }),
    soldAppointmentIds(),
  ]);

  const errors: Report["errors"] = {};
  if (fb.status === "rejected") errors.fb = normalizeError(fb.reason).message;
  const dbError = [customers, booked, visits, cards, payments, refunds, deposits, sold].find((r) => r.status === "rejected");
  if (dbError) errors.db = normalizeError(dbError.reason).message;

  // Join many-to-one trả object (kiểu suy ra của supabase-js là mảng).
  const sellers = new Map<string, NonNullable<Seller>>();
  const sellerId = (card: CardPeople) => {
    const person = cardSeller(card);
    if (person) sellers.set(person.id, person);
    return person?.id ?? "";
  };
  const money = cards.status === "fulfilled" && payments.status === "fulfilled" && refunds.status === "fulfilled" && deposits.status === "fulfilled" ? receivedCash<CashRow>([
    ...(cards.value as unknown as (CardPeople & { created_at: string; deposit_used: number; sheet_ref: string | null })[])
      .filter((c) => c.deposit_used > 0)
      .map((c) => ({ kind: "deposit" as const, at: c.created_at, amount: c.deposit_used, seller: sellerId(c), sheet: !!c.sheet_ref })),
    ...(payments.value as unknown as { paid_at: string; amount: number; card: CardPeople & { sheet_ref: string | null } }[])
      .map((p) => ({ kind: "payment" as const, at: p.paid_at, amount: p.amount, seller: sellerId(p.card), sheet: !!p.card.sheet_ref })),
    ...(refunds.value as unknown as (CardPeople & { refunded_at: string; refund_amount: number; sheet_ref: string | null })[])
      .map((c) => ({ kind: "refund" as const, at: c.refunded_at, amount: -c.refund_amount, seller: sellerId(c), sheet: !!c.sheet_ref })),
  ], deposits.value && deposits.value.map((d) => {
    const card = depositCard(d.customer.cards);
    return { kind: "deposit" as const, at: d.received_at, amount: d.amount, seller: card ? sellerId(card) : "", sheet: false };
  })) : null;
  const rows = buildDays(start, to, {
    fb: fb.status === "fulfilled" ? fb.value.days : null,
    customers: customers.status === "fulfilled" ? customers.value : null,
    appointments: booked.status === "fulfilled" ? booked.value : null,
    visits: visits.status === "fulfilled" && sold.status === "fulfilled"
      ? visits.value.map((v) => ({ ...v, sold: sold.value.has(v.id) })) : null,
    cards: cards.status === "fulfilled"
      ? (cards.value as unknown as (Parameters<typeof cardMoney>[0] & { created_at: string })[]).map((c) => ({ created_at: c.created_at, ...cardMoney(c) }))
      : null,
    money,
  }, Date.now(), current);
  return {
    rows, errors, money, sellers,
    currency: fb.status === "fulfilled" ? fb.value.currency : null,
    booked: booked.status === "fulfilled" ? booked.value : null,
    refunds: refunds.status === "fulfilled" ? refunds.value as unknown as { refunded_at: string; refund_amount: number }[] : null,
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
  const report: Report = { currency: null, rows: [], sales: null, hidden: null, errors: {}, kpis: null, month: { asOf: to, revenue: null }, reviews: null, refunds: null };
  if (error) return { ...report, error };

  const supabase = await createClient();
  const today = vnToday();
  // Tháng đã qua: tới hết tháng. Tháng này (hoặc kỳ lấn sang tháng sau): tới hôm nay.
  const asOf = monthEnd(to) < today ? monthEnd(to) : today;
  const [daily, [hidden, master, telesales, team, kpis, month, reviews]] = await Promise.all([
    loadDaily(supabase, previous.from, to, source, from),
    Promise.allSettled([
      SHEET_ENABLED && source === "crm" ? hiddenSheet(supabase, supaRange(from, to)) : null,
      source !== "sheet" && canViewMasterReport(me) ? getMasterReport(from, to) : null,
      me.permissions.includes("telesales.view") ? getTelesalesStaff(from, to, source) : null,
      source !== "sheet" && me.permissions.includes("cards.view") && salesReportScope(me) === "team"
        ? getSalesReport(from, to) : null,
      fetchAll<KpiRow>((a, b) => supabase.from("report_kpis").select("month, metric, target").order("month").order("metric").range(a, b)),
      monthRevenue(supabase, asOf, source),
      loadReviews(from, to),
    ]),
  ]);
  const { money, sellers } = daily;
  report.rows = daily.rows;
  report.currency = daily.currency;
  report.errors = daily.errors;
  if (kpis.status === "fulfilled") report.kpis = kpis.value;
  else report.errors.kpi = normalizeError(kpis.reason).message;
  report.month = { asOf, revenue: month.status === "fulfilled" ? month.value : null };
  if (month.status === "rejected") report.errors.db ??= normalizeError(month.reason).message;
  if (reviews.status === "fulfilled") report.reviews = reviews.value;
  else report.errors.db ??= normalizeError(reviews.reason).message;
  const refunded = daily.refunds?.filter((r) => dayInRange(r.refunded_at, from, to));
  if (refunded) report.refunds = { count: refunded.length, amount: refunded.reduce((sum, r) => sum + r.refund_amount, 0) };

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
    const { cur, masters, reviews } = master.value.data;
    report.master = { cur, masters, reviews };
  } else if (master.value?.error) report.masterError = master.value.error;

  if (hidden.status === "fulfilled") report.hidden = hidden.value;
  else report.errors.db ??= normalizeError(hidden.reason).message;

  // Tiền thẻ sheet cũ không có người bán trên CRM → không chia theo Sales.
  if (!report.salesTeam) report.sales = money && [...cashBySeller(money.filter((m) => !m.sheet), from, to)]
    .map(([seller, collected]) => ({ seller, collected, profile: sellers.get(seller) ?? null })).sort((a, b) => b.collected - a.collected);
  return report;
}
