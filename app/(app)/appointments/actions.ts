"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getTranslations } from "next-intl/server";
import { getCurrentProfile, requireAnyPermission, requirePermission } from "@/lib/auth";
import { appointmentPatchSchema, canSetVisitStatus, validateVisitStatus } from "@/lib/appointments";
import { ARRIVED_STATUSES, confirmPatch } from "@/lib/kpi";
import { latestMaster } from "@/lib/tours";
import { CUSTOMER_LIST_FIELDS } from "@/app/(app)/customers/customers-view";
import { BOOKED_STAGE, instagramUsername } from "@/lib/customer-options";
import { phoneOwner } from "@/lib/customers";
import { AppError, normalizeError } from "@/lib/errors";
import { regionNames } from "@/lib/id-regions";
import { formatPhone, isValidPhone } from "@/lib/phone";
import { sendMetaEvent, type MetaCustomer } from "@/lib/meta-capi";
import { sendCustomerMetaEvent } from "@/lib/meta-customer";
import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { fetchThreadMessages, type ChatMessage } from "@/lib/smax-messages";
import { SUMMARY_FIELDS } from "@/lib/chat-summary";
import type { ChatSummary } from "@/types/customer-360";
import { appendNotes, newNote, initialNotes, removeNote, withoutNote } from "@/lib/notes";
import type { AppointmentLog, AppointmentPatch } from "@/types/appointment";
import type { NoteInput, TimelineNote } from "@/types/note";
import type { Customer } from "@/types/customer";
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
  revalidatePath("/appointments");
}

async function failure(error: unknown) {
  const t = await getTranslations("appointments");
  return { error: error && typeof error === "object" && "code" in error && error.code === "23505"
    ? t("duplicate") : normalizeError(error).message };
}

const onlySales = async () =>
  new AppError(await te("salesOnlyStatus"), { code: "FORBIDDEN", status: 403 });

const RULE_FIELDS = ["visit_status", "technician_id", "sales_id"] as const;
type RuleRow = Parameters<typeof validateVisitStatus>[1];
const NEW_ROW: RuleRow = { visit_status: "waiting", technician_id: null, sales_id: null };

/**
 * Cột Xác nhận lịch (4 trạng thái) → giá trị DB: Huỷ / Đổi lịch ghi visit_status (nguồn duy nhất, `confirmPatch`) — Telesales
 * được làm khi khách chưa đến; Chờ / Đã xác nhận ghi booking_confirm. visit_status gửi kèm (Sales) thắng.
 */
async function resolveConfirm(db: Awaited<ReturnType<typeof client>>, id: string | null, patch: AppointmentPatch) {
  const { booking_confirm, ...rest } = patch;
  if (!booking_confirm) return rest;
  let visit = "waiting";
  if (id) {
    const { data, error } = await db.from("clinic_appointments").select("visit_status").eq("id", id).is("deleted_at", null).single();
    if (error) throw error;
    visit = data.visit_status;
  }
  const mapped = confirmPatch(booking_confirm, visit);
  if (!mapped) throw new AppError(await te("alreadyShowedUp"), { code: "VALIDATION", status: 400 });
  return { ...mapped, ...rest };
}

/** Quy tắc E3 (Master/Sales theo trạng thái) — báo lỗi dễ hiểu trước khi DB chặn. */
async function checkRules(db: Awaited<ReturnType<typeof client>>, id: string | null, patch: AppointmentPatch) {
  if (!RULE_FIELDS.some((f) => f in patch)) return;
  let current = NEW_ROW;
  if (id) {
    const { data, error } = await db.from("clinic_appointments")
      .select("visit_status,technician_id,sales_id").eq("id", id).is("deleted_at", null).single();
    if (error) throw error;
    current = data;
  }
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
  const serviceIds = patch.service_ids;
  if (serviceIds?.length) {
    checks.push(db.from("services").select("id").in("id", serviceIds).then(async ({ data, error }) => {
      if (error) throw error;
      if (data?.length !== serviceIds.length) throw new Error(await te("badService"));
    }));
  }
  await Promise.all(checks);
}

/** Khách tạo nhanh từ drawer Thêm lịch hẹn — tên + SĐT (+ người giới thiệu), stage mặc định Booking. */
const newCustomerSchema = z.object({
  full_name: z.string().trim().min(1).max(200),
  phone: z.string().refine(isValidPhone).transform(formatPhone),
  referrer_id: z.uuid().nullish(),
}).strict();

export async function createAppointment(
  customerRef: string | { full_name: string; phone: string; referrer_id?: string | null },
  { note, note_title, ...input }: AppointmentPatch & { scheduled_at: string; note?: string; note_title?: string },
): Promise<{ error?: string }> {
  try {
    const profile = await requirePermission("appointments.edit");
    const parsed = appointmentPatchSchema.parse(input);
    if (!parsed.scheduled_at) throw new Error(await te("dateRequired"));
    if (parsed.visit_status && parsed.visit_status !== "waiting" && !canSetVisitStatus(profile, parsed.visit_status)) throw await onlySales();
    const db = await client();
    const patch = await resolveConfirm(db, null, parsed);
    await Promise.all([validateReferences(db, patch), checkRules(db, null, patch)]);

    // Khách có sẵn: Telesales mặc định = Telesales đang phụ trách khách.
    // Khách mới: chặn trùng SĐT (DB không unique) rồi tạo với stage Booking.
    let customerId: string;
    let createdCustomer = false;
    let customerStaff: string | null = null;
    let meta: Omit<MetaCustomer, "id"> = { phone: null }; // thông tin khách gửi Meta để khớp
    if (typeof customerRef === "string") {
      customerId = z.uuid().parse(customerRef);
      const { data, error } = await db.from("customers")
        .select("staff_id, phone, full_name, region_code").eq("id", customerId).is("deleted_at", null).single();
      if (error) throw error;
      customerStaff = data.staff_id;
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
      customer_id: customerId, ...patch, service_ids: patch.service_ids ?? [],
      staff_id: patch.staff_id || customerStaff || null,
      created_by: profile.id,
      notes: initialNotes(note, profile, note_title), // ô Ghi chú ở form tạo → ghi chú đầu tiên của timeline
    }).select("id").single();
    if (error) {
      // Không để khách Booking mồ côi (không lịch) — gỡ khách vừa tạo nhanh.
      if (createdCustomer) await db.from("customers").delete().eq("id", customerId);
      throw error;
    }
    after(async () => { // Meta (chạy nền): đặt lịch; tạo lịch khi khách đã đến (walk-in) → thêm ShowUp.
      await sendMetaEvent("Schedule", appt.id, { id: customerId, ...meta });
      if (patch.visit_status && ARRIVED_STATUSES.includes(patch.visit_status)) await sendMetaEvent("ShowUp", appt.id, { id: customerId, ...meta });
    });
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
    const db = await client();
    const patch = await resolveConfirm(db, id, parsed);
    await Promise.all([validateReferences(db, patch), checkRules(db, id, patch)]);
    // Chuyển sang trạng thái đến → cần trạng thái cũ để chỉ gửi ShowUp 1 lần (chưa đến → đến).
    const arriving = patch.visit_status !== undefined && ARRIVED_STATUSES.includes(patch.visit_status);
    const before = arriving
      ? (await db.from("clinic_appointments").select("visit_status").eq("id", id).is("deleted_at", null).single()).data
      : null;
    const { data: saved, error } = await db.from("clinic_appointments").update(patch)
      .eq("id", id).is("deleted_at", null).select("id, customer_id").single();
    if (error) throw error;
    if (before && !ARRIVED_STATUSES.includes(before.visit_status)) {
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

/** Sửa địa chỉ khách ngay trong drawer lịch hẹn (Sales Management) — RLS customers_update cho phép appointments.edit. */
export async function patchCustomerAddress(
  customerId: string, input: { region_code: string | null; address_detail: string | null },
): Promise<{ error?: string }> {
  try {
    await requirePermission("appointments.edit");
    z.uuid().parse(customerId);
    const parsed = addressSchema.parse(input);
    const db = await client();
    const { error } = await db.from("customers").update({
      region_code: parsed.region_code || null, address_detail: parsed.address_detail || null,
    }).eq("id", customerId).is("deleted_at", null).select("id").single();
    if (error) throw error;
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
    await requirePermission("appointments.view");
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

/** Drawer Thông tin khách hàng ở /appointments — tải khi mở (bảng không kéo ghi chú/jsonb của mọi khách). */
export async function getCustomerDetail(customerId: string): Promise<{ customer?: Customer; region?: string | null; error?: string }> {
  try {
    await requirePermission("appointments.view");
    z.uuid().parse(customerId);
    const db = await createClient();
    const [{ data, error }, tours] = await Promise.all([
      db.from("customers").select(CUSTOMER_LIST_FIELDS).eq("id", customerId).is("deleted_at", null).single(),
      // Master = tour thật gần nhất (nguồn duy nhất là tours).
      db.from("tours").select("tour_date,technician_id,planned").eq("customer_id", customerId).is("deleted_at", null)
        .not("technician_id", "is", null),
    ]);
    if (error) throw error;
    if (tours.error) throw tours.error;
    const customer = data as unknown as Customer;
    const region = regionNames(customer.region_code);
    return {
      customer: { ...customer, instagram_username: instagramUsername(customer.instagram_username), technician_id: latestMaster(tours.data) },
      region: region ? [region.city, region.province].filter(Boolean).join(", ") : null,
    };
  } catch (error) {
    return { error: normalizeError(error).message };
  }
}

export type PickCustomer = { id: string; full_name: string; phone: string; staff_id: string | null };

/** Ô chọn khách của form Tạo lịch hẹn: mọi khách (kể cả sheet cũ), chỉ 4 cột — tải khi mở form, trang không gửi sẵn. */
export async function loadPickCustomers(): Promise<PickCustomer[]> {
  const db = await createClient();
  return fetchAll<PickCustomer>((a, b) => db.from("customers").select("id,full_name,phone,staff_id")
    .is("deleted_at", null).order("full_name").order("id").range(a, b));
}
