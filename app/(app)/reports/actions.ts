"use server";

import { requirePermission } from "@/lib/auth";
import { normalizeError } from "@/lib/errors";
import { fetchFbAdsDaily, supaRange } from "@/lib/marketing";
import { buildDays, previousRange, rangeError, salesCommission, type DayRow } from "@/lib/reports";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { te } from "@/lib/errors/translate";

const MAX_DAYS = 366;
type Seller = { user_name: string } | null;
/** Nguồn dữ liệu: tất cả / chỉ CRM / chỉ import từ Google Sheet cũ (`sheet_ref`). */
export type ReportSource = "all" | "crm" | "sheet";
const REPORT_SOURCES: readonly ReportSource[] = ["all", "crm", "sheet"];

export interface Report {
  /** Currency tài khoản ads (vd. "IDR"); null khi FB lỗi. */
  currency: string | null;
  /** Kỳ đang xem + kỳ liền trước cùng số ngày, tăng dần theo ngày. */
  rows: DayRow[];
  /** Hoa hồng Sales kỳ đang xem (5% tiền thực thu, theo người tạo thẻ); null = DB lỗi. */
  sales: ReturnType<typeof salesCommission> | null;
  previous: { from: string; to: string };
  errors: { fb?: string; db?: string };
  error?: string;
}

/** Lọc theo nguồn: CRM = `sheet_ref` null, Sheet = có `sheet_ref` (builder supabase-js không có kiểu chung → ép kiểu tại chỗ). */
function bySource<Q>(q: Q, source: ReportSource, col: string): Q {
  if (source === "all") return q;
  const f = q as unknown as { is(c: string, v: null): Q; not(c: string, op: string, v: null): Q };
  return source === "crm" ? f.is(col, null) : f.not(col, "is", null);
}

/** Báo cáo theo khoảng ngày VN `YYYY-MM-DD` (kèm kỳ trước để so sánh). */
export async function getReport(from: string, to: string, source: ReportSource = "all"): Promise<Report> {
  await requirePermission("reports.view");
  if (!REPORT_SOURCES.includes(source)) source = "all";
  const by = <Q,>(q: Q, col: string) => bySource(q, source, col);
  const badRange = rangeError(from, to, MAX_DAYS);
  const error = badRange ? await te(...badRange) : null;
  const previous = error ? { from, to } : previousRange(from, to);
  const report: Report = { currency: null, rows: [], sales: null, previous, errors: {} };
  if (error) return { ...report, error };

  const start = previous.from;
  const supabase = await createClient();
  const range = supaRange(start, to);

  const [fb, customers, booked, cards, payments, refunds] = await Promise.allSettled([
    fetchFbAdsDaily(start, to),
    fetchAll<{ id: string; created_at: string; deposit_amount: number | null }>((a, b) =>
      by(supabase
        .from("customers")
        .select("id, created_at, deposit_amount")
        .is("deleted_at", null)
        .gte("created_at", range.start)
        .lt("created_at", range.end), "sheet_ref")
        .order("created_at")
        .range(a, b),
    ),
    // Đặt lịch = lịch hẹn tạo trong kỳ (lib/kpi.ts).
    fetchAll<{ created_at: string }>((a, b) =>
      by(supabase
        .from("clinic_appointments")
        .select("created_at")
        .is("deleted_at", null)
        .gte("created_at", range.start)
        .lt("created_at", range.end), "sheet_ref")
        .order("id")
        .range(a, b),
    ),
    // Doanh thu = tiền thu ở thẻ liệu trình (Đã thu = cọc trừ vào thẻ + các lần thu), bỏ thẻ đã huỷ. Kèm người tạo thẻ (hoa hồng Sales).
    fetchAll((a, b) =>
      by(supabase
        .from("treatment_cards")
        .select("created_at, deposit_used, seller:profiles!created_by(user_name)")
        .is("cancelled_at", null)
        .gt("deposit_used", 0)
        .gte("created_at", range.start)
        .lt("created_at", range.end), "sheet_ref")
        .order("id")
        .range(a, b),
    ),
    fetchAll((a, b) =>
      by(supabase
        .from("treatment_card_payments")
        .select("paid_at, amount, card:treatment_cards!inner(cancelled_at, sheet_ref, seller:profiles!created_by(user_name))")
        .is("card.cancelled_at", null)
        .gte("paid_at", range.start)
        .lt("paid_at", range.end), "card.sheet_ref")
        .order("id")
        .range(a, b),
    ),
    // Hoàn cả thẻ: trừ doanh thu vào ngày hoàn.
    fetchAll((a, b) =>
      by(supabase
        .from("treatment_cards")
        .select("refunded_at, refund_amount, seller:profiles!created_by(user_name)")
        .is("cancelled_at", null)
        .gt("refund_amount", 0)
        .gte("refunded_at", range.start)
        .lt("refunded_at", range.end), "sheet_ref")
        .order("id")
        .range(a, b),
    ),
  ]);

  if (fb.status === "fulfilled") report.currency = fb.value.currency;
  else report.errors.fb = normalizeError(fb.reason).message;
  const dbError = [customers, booked, cards, payments, refunds].find((r) => r.status === "rejected");
  if (dbError) report.errors.db = normalizeError(dbError.reason).message;

  // Join many-to-one trả object (kiểu suy ra của supabase-js là mảng).
  const money = cards.status === "fulfilled" && payments.status === "fulfilled" && refunds.status === "fulfilled" ? [
    ...(cards.value as unknown as { created_at: string; deposit_used: number; seller: Seller }[])
      .map((c) => ({ at: c.created_at, amount: c.deposit_used, seller: c.seller?.user_name ?? "—" })),
    ...(payments.value as unknown as { paid_at: string; amount: number; card: { sheet_ref: string | null; seller: Seller } }[])
      .map((p) => ({ at: p.paid_at, amount: p.amount, seller: p.card.seller?.user_name ?? "—", sheet: !!p.card.sheet_ref })),
    ...(refunds.value as unknown as { refunded_at: string; refund_amount: number; seller: Seller }[])
      .map((c) => ({ at: c.refunded_at, amount: -c.refund_amount, seller: c.seller?.user_name ?? "—" })),
  ] : null;
  report.rows = buildDays(start, to, {
    fb: fb.status === "fulfilled" ? fb.value.days : null,
    customers: customers.status === "fulfilled" ? customers.value : null,
    appointments: booked.status === "fulfilled" ? booked.value : null,
    money,
  });
  // Tiền thẻ sheet cũ không có người bán trên CRM → không tính hoa hồng.
  report.sales = money && salesCommission(money.filter((m) => !("sheet" in m && m.sheet)), from, to);
  return report;
}
