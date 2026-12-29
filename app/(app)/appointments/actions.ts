"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getTranslations } from "next-intl/server";
import { getCurrentProfile, requireAnyPermission, requirePermission } from "@/lib/auth";
import { appointmentPatchSchema, canConfirmShowUp, canSetVisitStatus, validateVisitStatus } from "@/lib/appointments";
import { ARRIVED_STATUSES, confirmPatch, vnDay } from "@/lib/kpi";
import { BOOKED_STAGE, MANUAL_SOURCES, sourceValue, type ManualSource } from "@/lib/customer-options";
import { phoneOwner } from "@/lib/customers";
import { crmOnly } from "@/lib/sheet-data";
import { AppError, normalizeError } from "@/lib/errors";
import { regionNames } from "@/lib/id-regions";
import { formatPhone, isValidPhone } from "@/lib/phone";
import type { MetaCustomer } from "@/lib/meta-capi";
import { NEW_LEAD, sendCustomerMetaEvent, sendLeadIfNew, sendMetaEvent, type LeadState } from "@/lib/meta-customer";
import { soldAppointmentIds } from "@/lib/sold-appointments";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { fetchAll, must } from "@/lib/supabase/fetch-all";
import { fetchThreadMessages, type ChatMessage, type OtherChat } from "@/lib/smax-messages";
import { otherChats } from "@/lib/booking-check-server";
import { scanBookedCustomer, SUMMARY_FIELDS, translateMessages } from "@/lib/chat-summary";
import type { ChatSummary } from "@/types/customer-360";
import { appendNotes, newNote, initialNotes, removeNote, withoutNote } from "@/lib/notes";
import type { AppointmentLog, AppointmentPatch } from "@/types/appointment";
import type { NoteInput, TimelineNote } from "@/types/note";
import { te } from "@/lib/errors/translate";
import { SALES_DEPARTMENTS, TECHNICIAN_DEPARTMENTS, TELESALES_DEPARTMENTS } from "@/types/user";

async function client() {
  const profile = await getCurrentProfile();
  if (profile?.status !== "active") throw new Error(await te("login"));
  return createClient();
}

function refresh() {
  revalidatePath("/customers");
  revalidatePath("/customers/bookings");
  revalidatePath("/customers/potential"); // tạo lịch → khách tiềm năng tự sang Đã đặt lịch
  revalidatePath("/appointments");
  revalidatePath("/care/cards");
}

async function failure(error: unknown) {
  const t = await getTranslations("appointments");
  return { error: error && typeof error === "object" && "code" in error && error.code === "23505"
    ? t("duplicate") : normalizeError(error).message };
}

const onlySales = async () =>
  new AppError(await te("salesOnlyStatus"), { code: "FORBIDDEN", status: 403 });

const RULE_FIELDS = ["visit_status", "technician_id", "sales_id", "no_purchase_reason", "no_purchase_note"] as const;
type RuleRow = Parameters<typeof validateVisitStatus>[1];
const NEW_ROW: RuleRow = { visit_status: "waiting", technician_id: null, sales_id: null };

/**
 * Cột Xác nhận lịch (4 trạng thái) → giá trị DB: Huỷ / Đổi lịch ghi visit_status (nguồn duy nhất, `confirmPatch`) — Telesales
 * được làm khi khách chưa đến; Chờ / Đã xác nhận ghi booking_confirm. visit_status gửi kèm (Sales) thắng.
 */
async function resolveConfirm(patch: AppointmentPatch, current: RuleRow = NEW_ROW) {
  const { booking_confirm, ...rest } = patch;
  if (!booking_confirm) return rest;
  const mapped = confirmPatch(booking_confirm, current.visit_status);
  if (!mapped) throw new AppError(await te("alreadyShowedUp"), { code: "VALIDATION", status: 400 });
  return { ...mapped, ...rest };
}

/** Quy tắc E3 (Master/Sales theo trạng thái) — báo lỗi dễ hiểu trước khi DB chặn. */
async function checkRules(patch: AppointmentPatch, current: RuleRow = NEW_ROW) {
  if (!RULE_FIELDS.some((f) => f in patch)) return;
  const rule = validateVisitStatus(patch, current);
  if (rule) throw new AppError((await getTranslations("appointments.rule"))(rule.code), { code: "VALIDATION", status: 400 });
}

// Các kiểm tra độc lập → chạy song song.
async function validateReferences(db: Awaited<ReturnType<typeof client>>, patch: AppointmentPatch) {
  const checks: PromiseLike<void>[] = [];
  if (patch.staff_id) {
    checks.push(db.from("profiles").select("id").eq("id", patch.staff_id).eq("status", "active")
      .in("department", TELESALES_DEPARTMENTS).single().then(({ error }) => { if (error) throw error; }));
  }
  if (patch.sales_id) {
    checks.push(db.from("profiles").select("id").eq("id", patch.sales_id).eq("status", "active")
      .in("department", SALES_DEPARTMENTS).single().then(({ error }) => { if (error) throw error; }));
  }
  if (patch.technician_id) {
    checks.push(db.from("profiles").select("id").eq("id", patch.technician_id).eq("status", "active")
      .in("department", TECHNICIAN_DEPARTMENTS).single().then(({ error }) => { if (error) throw error; }));
  }
  await Promise.all(checks);
}

/** Khách tạo nhanh từ drawer Thêm lịch hẹn — tên + SĐT + nguồn (+ người giới thiệu), stage mặc định Booking. */
const newCustomerSchema = z.object({
  full_name: z.string().trim().min(1).max(200),
  phone: z.string().refine(isValidPhone).transform(formatPhone),
  source: z.enum(MANUAL_SOURCES).transform(sourceValue),
  referrer_id: z.uuid().nullish(),
}).strict();

export async function createAppointment(
  customerRef: string | { full_name: string; phone: string; source: ManualSource; referrer_id?: string | null },
  { note, note_title, ...input }: AppointmentPatch & { scheduled_at: string; note?: string; note_title?: string },
  allowSameDay = false,
): Promise<{ error?: string; sameDay?: string[] }> {
  try {
    const profile = await requirePermission("appointments.edit");
    const parsed = appointmentPatchSchema.parse(input);
    if (!parsed.scheduled_at) throw new Error(await te("dateRequired"));
    if (parsed.visit_status && parsed.visit_status !== "waiting" && !canSetVisitStatus(profile, parsed.visit_status)) throw await onlySales();
    const db = await client();
    const patch = await resolveConfirm(parsed);
    await Promise.all([validateReferences(db, patch), checkRules(patch)]);

    // Khách có sẵn: Telesales mặc định = Telesales đang phụ trách khách.
    // Khách mới: chặn trùng SĐT (DB không unique) rồi tạo với stage Booking.
    let customerId: string;
    let createdCustomer = false;
    let customerStaff: string | null = null;
    let before: LeadState = NEW_LEAD; // trước khi tạo lịch — DB tự nâng stage sau khi có lịch
    let meta: Omit<MetaCustomer, "id"> = { phone: null }; // thông tin khách gửi Meta để khớp
    if (typeof customerRef === "string") {
      customerId = z.uuid().parse(customerRef);
      const { data, error } = await db.from("customers")
        .select("staff_id, phone, source, stage, full_name, region_code").eq("id", customerId).is("deleted_at", null).single();
      if (error) throw error;
      // Khách đã có lịch còn hiệu lực cùng ngày → trả giờ các lịch đó để form hỏi lại trước khi tạo thêm.
      if (!allowSameDay) {
        const dayStart = Date.parse(`${vnDay(parsed.scheduled_at)}T00:00:00+07:00`);
        const { data: same, error: sameError } = await crmOnly(db.from("clinic_appointments").select("scheduled_at")
          .eq("customer_id", customerId).is("deleted_at", null).not("visit_status", "in", "(cancelled,rescheduled)")
          .gte("scheduled_at", new Date(dayStart).toISOString())
          .lt("scheduled_at", new Date(dayStart + 86_400_000).toISOString()).order("scheduled_at"));
        if (sameError) throw sameError;
        if (same.length) return { sameDay: same.map((a) => a.scheduled_at) };
      }
      customerStaff = data.staff_id;
      before = data;
      meta = { phone: data.phone, full_name: data.full_name, ...regionNames(data.region_code) };
    } else {
      const c = newCustomerSchema.parse(customerRef);
      const owner = await phoneOwner(db, c.phone);
      if (owner) return { error: (await getTranslations("appointments"))("phoneExists", { name: owner }) };
      const { data, error } = await db.from("customers").insert({
        ...c, stage: BOOKED_STAGE, staff_id: patch.staff_id ?? null,
        first_contact: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }),
      }).select("id").single();
      if (error) throw error;
      customerId = data.id;
      meta = { phone: c.phone, full_name: c.full_name };
      createdCustomer = true;
    }

    // Dịch vụ chỉ chọn trên lịch hẹn (khách không còn gắn dịch vụ).
    const { data: appt, error } = await db.from("clinic_appointments").insert({
      customer_id: customerId, ...patch,
      staff_id: patch.staff_id || customerStaff || null,
      created_by: profile.id,
      notes: initialNotes(note, profile, note_title), // ô Ghi chú ở form tạo → ghi chú đầu tiên của timeline
    }).select("id").single();
    if (error) {
      // Không để khách Booking mồ côi (không lịch) — gỡ khách vừa tạo nhanh. Người dùng không có quyền xoá khách → chạy phía server.
      if (createdCustomer) await createAdminClient().from("customers").delete().eq("id", customerId);
      throw error;
    }
    after(async () => { // Meta (chạy nền): vừa thành khách tiềm năng → Lead; đặt lịch; tạo lịch khi khách đã đến (walk-in) → thêm ShowUp.
      await sendLeadIfNew(db, customerId, before);
      await sendMetaEvent("Schedule", appt.id, { id: customerId, ...meta });
      if (patch.visit_status && ARRIVED_STATUSES.includes(patch.visit_status)) await sendMetaEvent("ShowUp", appt.id, { id: customerId, ...meta });
    });
    after(() => scanBookedCustomer(customerId, profile.id));
    refresh();
    return {};
  } catch (error) {
    return failure(error);
  }
}

export async function patchAppointment(id: string, input: AppointmentPatch): Promise<{ error?: string }> {
  try {
    const profile = await requirePermission("appointments.edit");
    z.uuid().parse(id);
    const parsed = appointmentPatchSchema.parse(input);
    if (parsed.visit_status !== undefined && !canSetVisitStatus(profile, parsed.visit_status)) throw await onlySales();
    if ((parsed.no_purchase_reason || parsed.no_purchase_note) && !canConfirmShowUp(profile)) throw await onlySales();
    const db = await client();
    // Đọc lịch hiện tại 1 lần cho cả xác nhận lịch, quy tắc trạng thái và ShowUp; sửa ngày / nhóm DV… thì không cần đọc.
    const current: RuleRow | undefined = parsed.booking_confirm || RULE_FIELDS.some((f) => f in parsed)
      ? must(await db.from("clinic_appointments").select("visit_status,technician_id,sales_id,no_purchase_reason,no_purchase_note").eq("id", id).is("deleted_at", null).single())
      : undefined;
    const patch = await resolveConfirm(parsed, current);
    await Promise.all([validateReferences(db, patch), checkRules(patch, current)]);
    // Lịch đã bán thẻ thì không thể là "Đã đến không mua", trừ khi thẻ đã hoàn hết tiền.
    if (patch.visit_status === "no_purchase") {
      if ((await soldAppointmentIds({ appointment_id: id })).size) throw new AppError((await getTranslations("appointments.rule"))("noPurchaseHasCard"), { code: "VALIDATION", status: 400 });
    }
    // Chỉ gửi ShowUp 1 lần: chưa đến → đến.
    const arriving = patch.visit_status !== undefined && ARRIVED_STATUSES.includes(patch.visit_status);
    const { data: saved, error } = await db.from("clinic_appointments").update(patch)
      .eq("id", id).is("deleted_at", null).select("id, customer_id").single();
    if (error) throw error;
    if (arriving && current && !ARRIVED_STATUSES.includes(current.visit_status)) {
      after(() => sendCustomerMetaEvent(db, "ShowUp", id, saved.customer_id)); // Meta: khách đến (chạy nền)
    }
    refresh();
    return {};
  } catch (error) {
    return failure(error);
  }
}

const addressSchema = z.object({
  region_code: z.string().trim().regex(/^(\d{2}(\.\d{2})?)?$/).nullable(),
  address_detail: z.string().trim().max(500).nullable(),
});

/** Sửa địa chỉ khách ngay trong drawer lịch hẹn (Sales Management) — Sales không có quyền sửa bảng khách nên đi qua RPC hẹp. */
export async function patchCustomerAddress(
  customerId: string, input: { region_code: string | null; address_detail: string | null },
): Promise<{ error?: string }> {
  try {
    await requirePermission("appointments.edit");
    z.uuid().parse(customerId);
    const parsed = addressSchema.parse(input);
    const db = await client();
    const saved = must(await db.rpc("set_customer_address", {
      p_customer_id: customerId, p_region_code: parsed.region_code, p_address_detail: parsed.address_detail,
    }));
    if (!saved) throw new Error(await te("customerNotFound"));
    refresh();
    return {};
  } catch (error) {
    return failure(error);
  }
}

// Cột ghi chú timeline của lịch: notes (ghi chú lịch hẹn / Telesales) và sales_notes (ghi chú Sales).
const noteField = z.enum(["notes", "sales_notes"]);
type NoteField = z.infer<typeof noteField>;

/** Thêm 1 ghi chú vào timeline của lịch — nối nguyên tử qua RPC (server stamp id, thời gian, người ghi). */
export async function addAppointmentNote(id: string, field: NoteField, input: NoteInput): Promise<{ error?: string }> {
  try {
    const profile = await requirePermission("appointments.edit");
    z.uuid().parse(id);
    const column = noteField.parse(field);
    const note = newNote(input, profile);
    const db = await client();
    const { data, error } = await db.from("clinic_appointments").select("id")
      .eq("id", id).is("deleted_at", null).single();
    if (error) throw error;
    await appendNotes(db, { table: "clinic_appointments", column }, data.id, [note]);
    refresh();
    return {};
  } catch (error) {
    return failure(error);
  }
}

/** Xoá 1 ghi chú khỏi timeline của lịch — chỉ người ghi hoặc admin. */
export async function deleteAppointmentNote(id: string, field: NoteField, noteId: string): Promise<{ error?: string }> {
  try {
    const profile = await requirePermission("appointments.edit");
    z.uuid().parse(id);
    const column = noteField.parse(field);
    const db = await client();
    const { data, error } = await db.from("clinic_appointments").select(column)
      .eq("id", id).is("deleted_at", null).single();
    if (error) throw error;
    const notes = await withoutNote((data as Record<string, TimelineNote[]>)[column] ?? [], noteId, profile);
    if (!notes) return {};
    await removeNote(db, { table: "clinic_appointments", column }, id, noteId);
    refresh();
    return {};
  } catch (error) {
    return failure(error);
  }
}

/** Log thay đổi của 1 lịch hẹn (`clinic_appointment_logs`, trigger ghi), mới nhất trước — drawer Quản lý đặt lịch. */
export async function getAppointmentLogs(appointmentId: string): Promise<{ logs?: AppointmentLog[]; error?: string }> {
  try {
    await requireAnyPermission("appointments.view", "customers.view"); // Telesales mở lịch ở Quản lý đặt lịch
    z.uuid().parse(appointmentId);
    const db = await createClient();
    const { data, error } = await db
      .from("clinic_appointment_logs")
      .select("id, appointment_id, action, changes, actor_id, created_at")
      .eq("appointment_id", appointmentId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return { logs: (data ?? []).map((l) => ({ ...l, appointment: null })) as AppointmentLog[] };
  } catch (error) {
    return { error: normalizeError(error).message };
  }
}

/** 30 tin SMAX gần nhất với khách (modal Tin nhắn, popup 360°). Link hội thoại đọc từ DB — không nhận link từ client. */
export async function getCustomerMessages(customerId: string): Promise<{ messages?: ChatMessage[]; error?: string }> {
  try {
    await requireAnyPermission("appointments.view", "customers.view");
    z.uuid().parse(customerId);
    const db = await createClient();
    const { data, error } = await db.from("customers").select("link:thread->>link").eq("id", customerId).single();
    if (error) throw error;
    return { messages: await fetchThreadMessages(data.link as string | null) };
  } catch (error) {
    return { error: normalizeError(error).message };
  }
}

/** Tin của khách ở kênh WA / IG khác (cùng SĐT) để chuyển qua lại trong modal Tin nhắn. Không có → []. */
export async function getOtherChats(customerId: string): Promise<{ chats?: OtherChat[]; error?: string }> {
  try {
    await requireAnyPermission("appointments.view", "customers.view");
    z.uuid().parse(customerId);
    const db = await createClient();
    const { data, error } = await db.from("customers").select("phone,link:thread->>link").eq("id", customerId).single();
    if (error) throw error;
    return { chats: await otherChats(data.link as string | null, data.phone ?? "") };
  } catch (error) {
    return { error: normalizeError(error).message };
  }
}

const translateSchema = z.array(z.object({ id: z.string(), out: z.boolean(), text: z.string().min(1).max(5000) })).min(1).max(60);

/** AI dịch các tin đang xem sang tiếng Việt (id tin → bản dịch), không lưu DB. */
export async function translateChat(messages: z.input<typeof translateSchema>): Promise<{ texts?: Record<string, string>; error?: string }> {
  try {
    await requireAnyPermission("appointments.view", "customers.view");
    return { texts: await translateMessages(translateSchema.parse(messages)) };
  } catch (error) {
    return { error: normalizeError(error).message };
  }
}

/** Bản tóm tắt AI đã lưu của khách (cột phải modal Tin nhắn) — chỉ đọc, chưa có → null. */
export async function getChatSummary(customerId: string): Promise<{ summary?: ChatSummary | null; error?: string }> {
  try {
    await requireAnyPermission("appointments.view", "customers.view");
    z.uuid().parse(customerId);
    const db = await createClient();
    const { data, error } = await db.from("customer_chat_summaries").select(SUMMARY_FIELDS)
      .eq("customer_id", customerId).maybeSingle();
    if (error) throw error;
    return { summary: (data ?? null) as ChatSummary | null };
  } catch (error) {
    return { error: normalizeError(error).message };
  }
}

export type PickCustomer = { id: string; full_name: string; phone: string; staff_id: string | null };

/** Ô chọn khách của form Tạo lịch hẹn: mọi khách (kể cả sheet cũ khi `SHEET_ENABLED`), chỉ 4 cột — tải khi mở form, trang không gửi sẵn. */
export async function loadPickCustomers(): Promise<PickCustomer[]> {
  const db = await createClient();
  return fetchAll<PickCustomer>((a, b) => crmOnly(db.from("customers").select("id,full_name,phone,staff_id")
    .is("deleted_at", null)).order("full_name").order("id").range(a, b));
}
