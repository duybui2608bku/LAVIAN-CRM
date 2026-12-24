"use server";

import {
  isFollowUpStage,
  isManualSource,
  isStage,
  instagramUsername,
  needsServiceGroup,
  phoneOptional,
  sourceValue,
  validPotentialStatus,
  validRating,
} from "@/lib/customer-options";
import { formatPhone, isValidPhone } from "@/lib/phone";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getTranslations } from "next-intl/server";

import { serviceCategoriesSchema } from "@/lib/appointments";
import { isCustomerFile } from "@/lib/customer-files";
import { phoneOwner } from "@/lib/customers";
import { crmOnly } from "@/lib/sheet-data";
import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { CUSTOMER_LIST_FIELDS } from "@/app/(app)/customers/customers-view";
import { getCurrentProfile, requireAnyPermission, requirePermission } from "@/lib/auth";
import { normalizeError } from "@/lib/errors";
import { appendNotes } from "@/lib/notes";
import { fetchFbAds } from "@/lib/marketing";
import { leadState, NEW_LEAD, sendLeadIfNew } from "@/lib/meta-customer";
import { todayUtc7 } from "@/lib/notifications";
import { rangeError } from "@/lib/reports";
import type { Appointment, AppointmentLog } from "@/types/appointment";
import type { Customer, CustomerInput, CustomerNote } from "@/types/customer";
import type { Service } from "@/types/service";
import { te } from "@/lib/errors/translate";

// Trang /customers + trang con lọc sẵn (Booking management, Khách tiềm năng) đọc cùng dữ liệu.
function revalidateCustomers() {
  revalidatePath("/customers");
  revalidatePath("/customers/bookings");
  revalidatePath("/customers/potential");
  revalidatePath("/appointments"); // cột Note Telesales ở Sales Management đọc customers.notes
}

type Result = { error?: string };

export type CustomerAppointmentsData = {
  appointments: Appointment[];
  logs: AppointmentLog[];
  services: Pick<Service, "id" | "name">[];
};

// Drawer cột Lịch hẹn: toàn bộ lịch chưa xoá + log thay đổi (mới nhất trước) của 1 khách.
export async function getCustomerAppointments(
  customerId: string,
): Promise<CustomerAppointmentsData & { error?: string }> {
  try {
    await requireAnyPermission("customers.view", "appointments.view");
    const supabase = await createClient();
    const [appts, logs, services] = await Promise.all([
      crmOnly(supabase
        .from("clinic_appointments")
        .select("id, customer_id, scheduled_at, booking_confirm, checked_in, visit_status, service_categories, service_ids, staff_id, sales_id, notes")
        .eq("customer_id", customerId)
        .is("deleted_at", null))
        .order("scheduled_at", { ascending: false }),
      crmOnly(supabase
        .from("clinic_appointment_logs")
        .select("id, appointment_id, action, changes, actor_id, created_at, appointment:clinic_appointments!inner(scheduled_at)")
        .eq("customer_id", customerId), "appointment.sheet_ref")
        .order("created_at", { ascending: false })
        .limit(200),
      supabase.from("services").select("id, name"),
    ]);
    const error = appts.error ?? logs.error ?? services.error;
    if (error) throw error;
    return {
      appointments: (appts.data ?? []) as Appointment[],
      logs: (logs.data ?? []) as unknown as AppointmentLog[],
      services: services.data ?? [],
    };
  } catch (e) {
    return { appointments: [], logs: [], services: [], error: normalizeError(e).message };
  }
}

// Note mới do server stamp thời điểm + người ghi (không tin client).
async function stampNote(text: string): Promise<CustomerNote> {
  const profile = await getCurrentProfile();
  return {
    text,
    at: new Date().toISOString(),
    // user_name có thể rỗng → fallback email để vẫn biết ai ghi.
    by: profile?.user_name || profile?.email || null,
    by_id: profile?.id ?? null,
  };
}

// Nguồn (source) không nằm trong clean(): tạo tay bắt buộc chọn, sửa thì qua manualSource().
// "" -> null. KHÔNG đụng cột notes
// (create dựa default '[]' của DB; note quản lý riêng qua addCustomerNote).
// 1 SĐT = 1 khách: thông báo khi SĐT đã thuộc khách khác (cùng câu với drawer tạo lịch).
async function phoneTaken(db: Awaited<ReturnType<typeof createClient>>, phone: string, exceptId?: string) {
  const name = await phoneOwner(db, phone, exceptId);
  return name ? (await getTranslations("appointments"))("phoneExists", { name }) : null;
}

// Tiềm năng / Cân nhắc bắt buộc lịch nhắc (DB có constraint chốt chặn, đây chỉ để báo lỗi dễ hiểu).
// Rời 2 stage này thì trigger DB tự xoá follow_up_at + ghi chuyển đổi.
async function followUpIso(v?: string | null): Promise<string> {
  const at = v ? new Date(v) : null;
  if (!at || Number.isNaN(at.getTime())) throw new Error(await te("reminderRequired"));
  return at.toISOString();
}

/** `noPhoneOk`: khách Instagram được để trống SĐT (lưu ""). */
async function clean(input: CustomerInput, noPhoneOk = false) {
  const nz = (v?: string | null) => (v && v.trim() !== "" ? v.trim() : null);
  if (!isStage(input.stage))
    throw new Error(await te("badStage"));
  const noPhone = noPhoneOk && !input.phone.trim();
  if (!noPhone && !isValidPhone(input.phone)) throw new Error(await te("badPhone"));
  const cats = serviceCategoriesSchema.safeParse(input.service_categories ?? []);
  if (!cats.success) throw new Error(await te("badServiceGroup"));
  const proof = nz(input.payment_confirm_url);
  if (proof && !isCustomerFile("deposit")(proof)) throw new Error(await te("badData"));
  const deposit = input.deposit_amount;
  if (deposit != null && (!Number.isSafeInteger(deposit) || deposit < 0)) throw new Error(await te("badData"));
  if (needsServiceGroup(input.stage) && cats.data.length === 0) throw new Error(await te("serviceGroupRequired"));
  return {
    service_categories: cats.data,
    ...(isFollowUpStage(input.stage) ? { follow_up_at: await followUpIso(input.follow_up_at) } : {}),
    ...(input.potential_status !== undefined ? { potential_status: validPotentialStatus(input.potential_status) } : {}),
    ...(input.referrer_id !== undefined ? { referrer_id: nz(input.referrer_id) } : {}),
    full_name: input.full_name.trim(),
    phone: noPhone ? "" : formatPhone(input.phone),
    social_name: nz(input.social_name),
    stage: input.stage,
    rating: validRating(input.rating),
    staff_id: nz(input.staff_id),
    sales_id: nz(input.sales_id),
    first_contact: nz(input.first_contact),
    payment_confirm_url: proof,
    ...(deposit !== undefined ? { deposit_amount: deposit } : {}),
    region_code: nz(input.region_code),
    address_detail: nz(input.address_detail)?.slice(0, 500) ?? null,
  };
}

/** Nguồn sửa tay → giá trị ghi DB. Khách đã có hội thoại SMAX thì nguồn theo hội thoại, không cho sửa. */
async function manualSource(db: Awaited<ReturnType<typeof createClient>>, id: string, source: string) {
  if (!isManualSource(source)) throw new Error(await te("badData"));
  const { data, error } = await db.from("customers").select("link:thread->>link").eq("id", id).single();
  if (error) throw error;
  if (data.link) throw new Error(await te("sourceLocked"));
  return sourceValue(source);
}

export async function createCustomer(input: CustomerInput): Promise<Result> {
  try {
    await requirePermission("customers.edit");
    if (!isManualSource(input.source)) throw new Error(await te("badData"));
    const supabase = await createClient();
    const row = { ...(await clean(input)), source: sourceValue(input.source) };
    const taken = await phoneTaken(supabase, row.phone);
    if (taken) return { error: taken };
    const { data, error } = await supabase.from("customers").insert(row).select("id").single();
    if (error) throw error;
    // Meta: khách mới tạo tay cũng là Lead; nhập bù khách cũ (ngày liên hệ trước hôm nay) thì không gửi.
    if (!row.first_contact || row.first_contact.slice(0, 10) === todayUtc7()) after(() => sendLeadIfNew(supabase, data.id, NEW_LEAD));
    revalidateCustomers();
    return {};
  } catch (e) {
    return { error: normalizeError(e).message };
  }
}

export async function updateCustomer(
  id: string,
  input: CustomerInput,
): Promise<Result> {
  try {
    await requirePermission("customers.edit");
    const supabase = await createClient();
    const cur = await leadState(supabase, id);
    const source = input.source === undefined ? cur.source : await manualSource(supabase, id, input.source);
    const row = { ...(await clean(input, phoneOptional(source))), ...(input.source === undefined ? {} : { source }) };
    const taken = await phoneTaken(supabase, row.phone, id);
    if (taken) return { error: taken };
    const { error } = await supabase
      .from("customers")
      .update(row)
      .eq("id", id);
    if (error) throw error;
    after(() => sendLeadIfNew(supabase, id, cur)); // Meta: vừa thành khách tiềm năng (WA: lên Tiềm năng trở lên)
    revalidateCustomers();
    if (input.referrer_id !== undefined) revalidatePath("/referrals");
    return {};
  } catch (e) {
    const message = normalizeError(e).message;
    // Trigger customers_deposit_guard: cọc không thấp hơn phần đã trừ vào thẻ.
    if (message.includes("deposit_below_used")) return { error: (await getTranslations("appointments"))("depositBelowUsed") };
    // Trigger customers_referrer_guard: khách đã có thẻ → chỉ admin đổi / gỡ người giới thiệu.
    return { error: message.includes("referrer_locked") ? (await getTranslations("referrals"))("locked") : message };
  }
}

/** Thêm 1 ghi chú (tiêu đề không bắt buộc): nối nguyên tử qua RPC (server stamp id + at + by). */
export async function addCustomerNote(
  id: string,
  input: { title: string; text: string },
): Promise<Result> {
  try {
    await requirePermission("customers.edit");
    const trimmed = input.text.trim().slice(0, 10000);
    if (!trimmed) return {};
    const title = input.title.trim().slice(0, 120) || null;
    const supabase = await createClient();
    const note = { id: crypto.randomUUID(), title, ...(await stampNote(trimmed)) };
    if (!(await appendNotes(supabase, { table: "customers", column: "notes" }, id, [note])))
      throw new Error(await te("customerNotFound"));
    revalidateCustomers();
    return {};
  } catch (e) {
    return { error: normalizeError(e).message };
  }
}

/** Số tin nhắn từ các tài khoản quảng cáo FB trong khoảng ngày `YYYY-MM-DD` (pipeline /customers). */
export async function getAdMessages(
  from: string,
  to: string,
): Promise<{ messages?: number; error?: string }> {
  if (!(await getCurrentProfile())?.permissions.includes("customers.view"))
    return { error: await te("forbidden") };
  const badRange = rangeError(from, to);
  const error = badRange ? await te(...badRange) : null;
  if (error) return { error };
  try {
    return { messages: (await fetchFbAds(from, to)).messages };
  } catch (err) {
    return { error: normalizeError(err).message };
  }
}

/**
 * /customers khi ẩn dữ liệu sheet cũ: trang chỉ gửi khách CRM, khách sheet khớp ô tìm (tên/SĐT) mới hỏi DB.
 * Hàm SQL `search_sheet_customers` cùng luật với `matchesNameOrPhone`; RLS customers vẫn áp dụng.
 */
export async function searchSheetCustomers(q: string): Promise<Customer[]> {
  const term = q.trim().slice(0, 100);
  if (!term) return [];
  const db = await createClient();
  const rows = await fetchAll((a, b) => db.rpc("search_sheet_customers", { q: term })
    .select(CUSTOMER_LIST_FIELDS).order("created_at", { ascending: false }).order("id").range(a, b)
    .overrideTypes<Customer[], { merge: false }>());
  return rows.map((c) => ({ ...c, instagram_username: instagramUsername(c.instagram_username) }));
}
