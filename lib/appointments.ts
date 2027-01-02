import { z } from "zod";

import type { Appointment, BookingStatus, NoPurchaseReason, ShownVisitStatus, VisitStatus } from "@/types/appointment";
import type { TimelineNote } from "@/types/note";
import { paidOf } from "./cards.ts";
import { ARRIVED_STATUSES, hasDeposit } from "./kpi.ts";

// Literal (không import giá trị từ types/ — node --test không hiểu alias "@/"); test đối chiếu BOOKING_STATUSES.
export const BOOKING_STATUS_VALUES = ["pending", "confirmed", "cancelled", "rescheduled"] as const satisfies readonly BookingStatus[];
export const VISIT_STATUS_VALUES = ["waiting", "arrived", "in_progress", "done", "no_purchase", "rescheduled", "cancelled"] as const satisfies readonly VisitStatus[];
export const NO_PURCHASE_REASON_VALUES = ["price", "thinking", "family", "fear", "not_suitable", "no_service", "no_time", "competitor", "other"] as const satisfies readonly NoPurchaseReason[];

/** Nhóm dịch vụ (chọn nhiều, mã service_groups.id): bỏ trùng. Dùng chung CRM + lead-form. */
export const serviceCategoriesSchema = z.array(z.string().regex(/^[a-z0-9_]+$/).max(40)).max(10)
  .transform((cats) => [...new Set(cats)]);

/** Clinic confirmation (Show-up) chỉ họ Sales (Sales, Sales Leader) được đổi (admin luôn toàn quyền). */
export function canConfirmShowUp(profile: { role: string; department: string | null } | null | undefined): boolean {
  return profile?.role === "admin" || profile?.department === "sales" || profile?.department === "sales_leader";
}

/** Đổi Status lịch: Sales/admin mọi trạng thái; Master / Master Leader chỉ được chọn "Đã thực hiện". */
export function canSetVisitStatus(profile: { role: string; department: string | null } | null | undefined, status: VisitStatus): boolean {
  return canConfirmShowUp(profile) || ((profile?.department === "technician" || profile?.department === "technician_leader") && status === "done");
}

type RuleFields = {
  visit_status: string; technician_id: string | null; sales_id: string | null;
  no_purchase_reason?: string | null; no_purchase_note?: string | null;
};
/** Mã lỗi quy tắc E3 → i18n `appointments.rule.<code>`; field = ô hiện lỗi ở Drawer. */
export type AppointmentRuleError = { code: "doneNeedsMaster" | "inProgressNeedsStaff" | "salesRequired" | "noPurchaseNeedsReason" | "otherNeedsNote"; field: keyof RuleFields };

/**
 * Quy tắc E3 khi lưu lịch (chỉ xét quy tắc có trường nằm trong `patch`, để lịch cũ vẫn sửa được trường khác):
 * Đang thực hiện cần Master hoặc Sales; Đã thực hiện cần Master. DB có check NOT VALID tương ứng.
 * Đã đến không mua cần lý do; lý do Khác cần ghi chi tiết.
 * Sales bắt buộc: lịch đã có Sales thì không gỡ về trống (drawer chặn luôn lịch chưa có Sales).
 * Tiền không còn ở lịch hẹn — chỉ ở thẻ liệu trình.
 */
export function validateVisitStatus(patch: Partial<RuleFields>, current: RuleFields): AppointmentRuleError | null {
  if (!["visit_status", "technician_id", "sales_id", "no_purchase_reason", "no_purchase_note"].some((k) => k in patch)) return null;
  if ("sales_id" in patch && !patch.sales_id && current.sales_id) return { code: "salesRequired", field: "sales_id" };
  const next = { ...current, ...patch };
  if (next.visit_status === "done" && !next.technician_id) return { code: "doneNeedsMaster", field: "technician_id" };
  if (next.visit_status === "in_progress" && !next.technician_id && !next.sales_id)
    return { code: "inProgressNeedsStaff", field: "technician_id" };
  if (next.visit_status === "no_purchase") {
    if (!next.no_purchase_reason) return { code: "noPurchaseNeedsReason", field: "no_purchase_reason" };
    if (next.no_purchase_reason === "other" && !next.no_purchase_note?.trim()) return { code: "otherNeedsNote", field: "no_purchase_note" };
  }
  return null;
}

/** Trạng thái hiện trên màn hình: Đã đến mà lịch đã bán thẻ → Đã mua (huỷ thẻ thì tự về Đã đến). Đang / Đã thực hiện giữ nguyên. */
export const shownVisitStatus = (a: { visit_status: VisitStatus; has_card?: boolean }): ShownVisitStatus =>
  a.visit_status === "arrived" && a.has_card ? "purchased" : a.visit_status;

/** Lọc theo trạng thái: "Đã đến" gồm cả Đã mua (khách mua là khách đã đến), "Đã mua" chỉ lịch có thẻ. */
export const matchesVisitStatus = (a: { visit_status: VisitStatus; has_card?: boolean }, status: string) =>
  a.visit_status === status || shownVisitStatus(a) === status;

/** Lý do "Đã đến không mua" + chi tiết trên 1 dòng; lịch trạng thái khác → null. */
export function noPurchaseText(a: Pick<Appointment, "visit_status" | "no_purchase_reason" | "no_purchase_note">, label: (r: NoPurchaseReason) => string) {
  if (a.visit_status !== "no_purchase" || !a.no_purchase_reason) return null;
  return [label(a.no_purchase_reason), a.no_purchase_note].filter(Boolean).join(" · ");
}

/** Ghi chú Sales của lịch, gồm cả lý do không mua (1 ghi chú không có id → không xoá được, sửa ở trạng thái lịch), cũ → mới. */
export function salesNotesOf(
  a: Pick<Appointment, "scheduled_at" | "visit_status" | "no_purchase_reason" | "no_purchase_note" | "no_purchase_log" | "sales_notes">,
  label: (r: NoPurchaseReason) => string,
): (Omit<TimelineNote, "id"> & { id?: string })[] {
  const text = noPurchaseText(a, label);
  if (!text) return a.sales_notes;
  const reason = { title: null, text, at: a.no_purchase_log?.at ?? a.scheduled_at, by: null, by_id: a.no_purchase_log?.by_id ?? null };
  return [...a.sales_notes, reason].sort((x, y) => Date.parse(x.at) - Date.parse(y.at));
}

export const appointmentPatchSchema = z.object({
  scheduled_at: z.iso.datetime({ offset: true }),
  booking_confirm: z.enum(BOOKING_STATUS_VALUES),
  visit_status: z.enum(VISIT_STATUS_VALUES),
  no_purchase_reason: z.enum(NO_PURCHASE_REASON_VALUES).nullable(),
  no_purchase_note: z.string().trim().max(500).transform((v) => v || null).nullable(),
  service_categories: serviceCategoriesSchema,
  staff_id: z.uuid().nullable(),
  sales_id: z.uuid().nullable(),
  technician_id: z.uuid().nullable(),
}).partial().strict()
  .refine((patch) => Object.keys(patch).length > 0);

/**
 * Lịch "gần bây giờ" nhất của mỗi khách: lịch sắp tới sớm nhất, không có thì lịch đã qua gần nhất.
 * Dùng chung cột Lịch hẹn / Sales Status ở trang Khách hàng + Khách tiềm năng.
 */
export function nearestByCustomer<T extends { customer_id: string; scheduled_at: string }>(appointments: T[], now: number) {
  // Lịch đã qua cộng thêm số rất lớn để luôn xếp sau lịch sắp tới.
  const rank = (a: T) => {
    const diff = Date.parse(a.scheduled_at) - now;
    return diff >= 0 ? diff : Number.MAX_SAFE_INTEGER / 2 - diff;
  };
  const map = new Map<string, T>();
  for (const a of appointments) {
    const cur = map.get(a.customer_id);
    if (!cur || rank(a) < rank(cur)) map.set(a.customer_id, a);
  }
  return map;
}

/**
 * Id các lịch của KHÁCH MỚI (chấm xanh ở Sales Management; còn lại chấm cam): khách chưa có lịch nào đã đến xếp sớm hơn lịch này.
 * Lần đến đầu tiên vẫn là khách mới (kể cả đã làm xong); lịch sau đó (vd Retouch) là khách cũ.
 * Lịch không đến (Chưa đến / Đổi lịch) không làm khách thành khách cũ. Đổi định nghĩa "khách mới" → sửa hàm này.
 */
export function newCustomerAppointmentIds(
  appointments: { id: string; customer_id: string; scheduled_at: string; visit_status: string }[],
): Set<string> {
  const firstVisit = new Map<string, number>();
  for (const a of appointments) {
    if (!ARRIVED_STATUSES.includes(a.visit_status)) continue;
    const at = Date.parse(a.scheduled_at);
    const cur = firstVisit.get(a.customer_id);
    if (cur === undefined || at < cur) firstVisit.set(a.customer_id, at);
  }
  return new Set(appointments
    .filter((a) => {
      const first = firstVisit.get(a.customer_id);
      return first === undefined || Date.parse(a.scheduled_at) <= first;
    })
    .map((a) => a.id));
}

/**
 * Dải số liệu Sales Management — tính trên các lịch đang lọc. Tiền lấy từ thẻ liệu trình bán ở lịch
 * (`moneyOf` → cardMoney, lịch chưa có thẻ = null): Doanh số (`bill`, gồm Upsale), Doanh thu (`paid`), Công nợ (`due`, không âm).
 * Khách mua = lịch đã bán thẻ; Trung bình đơn = Doanh số / Khách mua (chưa ai mua → null). Thực thu không theo lịch: lib/cash.ts.
 */
export function appointmentStats<T extends { visit_status: string }>(
  rows: T[],
  moneyOf: (row: T) => { value: number; upsale: number; due: number } | null | undefined,
) {
  const s = { total: rows.length, arrived: 0, cancelled: 0, rescheduled: 0, waiting: 0, purchases: 0, bill: 0, upsale: 0, paid: 0, due: 0 };
  for (const a of rows) {
    if (ARRIVED_STATUSES.includes(a.visit_status)) s.arrived++;
    else if (a.visit_status === "cancelled") s.cancelled++;
    else if (a.visit_status === "rescheduled") s.rescheduled++;
    else if (a.visit_status === "waiting") s.waiting++;
    const m = moneyOf(a);
    if (m) { s.purchases++; s.bill += m.value; s.upsale += m.upsale; s.paid += paidOf(m); s.due += Math.max(m.due, 0); }
  }
  return { ...s, avgOrder: s.purchases ? Math.round(s.bill / s.purchases) : null };
}

/** Khách cọc: số khách (mỗi khách 1 lần dù có nhiều lịch) có tiền cọc trong các lịch đang lọc + tổng cọc của họ. */
export function depositStats(rows: readonly { customer_id: string }[], depositOf: (customerId: string) => number | null | undefined) {
  const amounts = [...new Set(rows.map((r) => r.customer_id))].map(depositOf).filter(hasDeposit);
  return { customers: amounts.length, amount: amounts.reduce<number>((s, a) => s + Number(a), 0) };
}

/** Số liệu của mọi lịch đang lọc (ô tiền), riêng khách mới (ô đếm khách) và riêng khách cũ (ô Khách cũ). `newIds` từ `newCustomerAppointmentIds`. */
export function statsByCustomerType<T extends { id: string; visit_status: string }>(
  rows: T[], newIds: ReadonlySet<string>, moneyOf: Parameters<typeof appointmentStats<T>>[1],
) {
  return {
    all: appointmentStats(rows, moneyOf),
    fresh: appointmentStats(rows.filter((r) => newIds.has(r.id)), moneyOf),
    old: appointmentStats(rows.filter((r) => !newIds.has(r.id)), moneyOf),
  };
}
