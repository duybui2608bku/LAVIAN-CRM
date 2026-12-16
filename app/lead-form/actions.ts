"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { summarizeAndSave } from "@/lib/chat-summary";
import { normalizeError } from "@/lib/errors";
import { appendNotes } from "@/lib/notes";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchThreadMessages, type ChatMessage } from "@/lib/smax-messages";
import { instagramUsername, isFollowUpStage, isMetaLead, isStage, leadSource, needsAppointment, needsServiceGroup, phoneOptional } from "@/lib/customer-options";
import { serviceCategoriesSchema } from "@/lib/appointments";
import { phoneOwner } from "@/lib/customers";
import { crmOnly } from "@/lib/sheet-data";
import { formatPhone, isValidPhone } from "@/lib/phone";
import { regionNames } from "@/lib/id-regions";
import { sendMetaEvent } from "@/lib/meta-customer";
import { vnToday as today, type LeadVoucher } from "@/lib/cards";
import { leadUser, type LeadUser } from "@/lib/lead-auth";
import { createUploadToken } from "@/lib/upload-token";
import { isCustomerFile } from "@/lib/customer-files";
import { signCustomerFile } from "@/lib/customer-files-server";
import type { CustomerNote } from "@/types/customer";
import { te } from "@/lib/errors/translate";

const schema = z.object({
  customer_id: z.string().trim().max(200),
  full_name: z.string().trim().min(1).max(120),
  // "" = chưa có SĐT — chỉ hợp lệ với nguồn Instagram (kiểm tra trong submitLead).
  phone: z.string().refine((v) => !v.trim() || isValidPhone(v)).transform((v) => (v.trim() ? formatPhone(v) : "")),
  note: z.string().trim().max(1000),
  stage: z.string(),
  // Tiền cọc (IDR, số nguyên) — chỉ lưu khi giai đoạn là "deposited".
  deposit_amount: z.number().int().min(0).max(1e12).nullable().catch(null),
  website: z.string(),
  // Lịch nhắc follow-up (Tiềm năng / Cân nhắc) — KHÔNG phải lịch hẹn. Hỏng/thiếu → null.
  follow_up_at: z.iso.datetime({ offset: true }).nullable().optional().catch(null),
  // Nhóm dịch vụ khách quan tâm — lưu trên khách + lịch hẹn kèm (nếu có). Bắt buộc theo needsServiceGroup.
  service_categories: serviceCategoriesSchema.catch([]),
  // Lịch hẹn tới chi nhánh (stage khác Tiềm năng / Cân nhắc). Hỏng/thiếu → null (Booking thì báo thiếu).
  appointment: z
    .object({
      scheduled_at: z.iso.datetime({ offset: true }),
    })
    .nullable()
    .optional()
    .catch(null),
  // Ảnh xác nhận thanh toán (null = xoá). Hỏng/thiếu → undefined: không đụng giá trị cũ.
  payment_confirm_url: z.string().refine(isCustomerFile("deposit")).nullable().optional().catch(undefined),
  // Mã vùng Kemendagri "31" | "31.71"; "" = chưa chọn. Sai định dạng → "".
  region_code: z.string().regex(/^\d{2}(\.\d{2})?$/).or(z.literal("")).catch(""),
  // Thiếu (ô đang tạm ẩn ở form) → undefined: không đụng giá trị cũ.
  address_detail: z.string().trim().max(500).optional().catch(undefined),
  social_name: z.string().trim().max(200).catch(""),
  picture: z.string().trim().max(2000).catch(""),
  tags: z
    .array(
      z.object({
        id: z.string().optional(),
        name: z.string().max(200),
        alias: z.string().optional(),
        time: z.string().optional(),
      }),
    )
    .max(50)
    .catch([]),
  thread: z
    .object({
      id: z.string().optional(),
      tid: z.string().optional(),
      message: z.string().max(2000).optional(),
      link: z.string().max(2000).optional(),
    })
    .nullable()
    .catch(null),
  // Nguyên `data` của event __SM_FORM_CUSTOMER — giới hạn ~200KB, hỏng thì bỏ qua.
  smax_data: z
    .record(z.string(), z.unknown())
    .refine((v) => JSON.stringify(v).length <= 200_000)
    .nullable()
    .catch(null),
});

export type LeadInput = z.input<typeof schema>;
export type LeadMode = "create" | "update";

export type LeadCustomer = {
  stage: string;
  staff_id: string;
  staff_name: string;
  staff_avatar: string | null;
  deposit_amount: number | null;
  payment_confirm_url: string | null;
  /** Link tạm để hiện ảnh cọc: iframe SMAX không có phiên CRM nên không mở được /api/files. */
  payment_confirm_preview: string | null;
  region_code: string;
  address_detail: string;
  follow_up_at: string | null;
  service_categories: string[];
  /** Voucher của khách (1 mã / khách): trong ngày phát 500k, quá ngày 300k — null khi chưa có. */
  voucher: LeadVoucher | null;
};

// Mã voucher: LV + 6 ký tự dễ đọc (bỏ 0/O, 1/I/L) — khách đọc/gõ lại không nhầm.
const VOUCHER_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newVoucherCode = () => "LV" + Array.from({ length: 6 }, () => VOUCHER_CHARS[randomInt(VOUCHER_CHARS.length)]).join("");

const LEAD_FIELDS =
  "id, smax_customer_id, phone, source, stage, staff_id, deposit_amount, payment_confirm_url, region_code, address_detail, follow_up_at, service_categories, staff:profiles!staff_id(user_name, avatar_url), vouchers(code, issued_on, kind)"; // voucher kèm cùng select, lọc kind ở JS

type LeadRow = {
  id: string;
  smax_customer_id: string | null;
  phone: string | null;
  source: string | null;
  stage: string | null;
  staff_id: string | null;
  deposit_amount: number | string | null;
  payment_confirm_url: string | null;
  region_code: string | null;
  address_detail: string | null;
  follow_up_at: string | null;
  service_categories: string[] | null;
  staff: unknown;
  vouchers: { code: string; issued_on: string; kind: string }[] | null;
  /** Tìm theo SĐT (không khớp SMAX id) — vd khách IG chuyển sang WA có SMAX id mới. */
  viaPhone: boolean;
};

/** Khách của lead trong CRM: theo SMAX id; không có thì theo SĐT — khách tạo trước nhất (giữ kênh đầu). */
async function findLeadRow(smaxId: string, phone: string): Promise<LeadRow | null> {
  const db = createAdminClient();
  if (smaxId) {
    const { data, error } = await db.from("customers").select(LEAD_FIELDS)
      .eq("smax_customer_id", smaxId).is("deleted_at", null).maybeSingle();
    if (error) throw error;
    if (data) return { ...(data as Omit<LeadRow, "viaPhone">), viaPhone: false };
  }
  if (!isValidPhone(phone)) return null;
  const { data, error } = await crmOnly(db.from("customers").select(LEAD_FIELDS)
    .eq("phone", formatPhone(phone)).is("deleted_at", null))
    .order("created_at").limit(1).maybeSingle();
  if (error) throw error;
  return data ? { ...(data as Omit<LeadRow, "viaPhone">), viaPhone: true } : null;
}

/** Voucher Telesales đi kèm dòng khách (embed `vouchers` trong LEAD_FIELDS) — null khi chưa có. */
function rowVoucher(row: LeadRow): LeadVoucher | null {
  const v = row.vouchers?.find((x) => x.kind === "telesales");
  return v ? { code: v.code, date: v.issued_on } : null;
}

/** Voucher Telesales của khách (1 mã / khách, bảng `vouchers`) — null khi chưa có. */
async function telesalesVoucher(customerId: string): Promise<LeadVoucher | null> {
  const { data, error } = await createAdminClient().from("vouchers").select("code, issued_on")
    .eq("customer_id", customerId).eq("kind", "telesales").maybeSingle();
  if (error) throw error;
  return data ? { code: data.code, date: data.issued_on } : null;
}

/**
 * Lead-form vừa đăng nhập / mở lại: kiểm tra phiên (Telesales / Leader / admin đang làm việc) → người dùng
 * + token upload ảnh bill (hạn 24h, chỉ cấp cho người đã đăng nhập).
 */
export async function leadSession(token: string): Promise<{ user?: LeadUser; uploadToken?: string; error?: string }> {
  const user = await leadUser(token);
  if (!user) return { error: (await getTranslations("leadForm"))("loginForbidden") };
  return { user, uploadToken: createUploadToken(process.env.SUPABASE_SECRET_KEY!) };
}

// Khách đã có trong CRM (theo SMAX id hoặc SĐT) → trả giai đoạn + CSKH hiện tại để form fill sẵn,
// tránh bấm Cập nhật đè giá trị mặc định lên dữ liệu đã đổi ở CRM.
export async function checkLeadCustomer(
  token: string,
  customerId: string,
  phone = "",
): Promise<LeadCustomer | null> {
  const id = z.string().trim().max(200).safeParse(customerId);
  const tel = z.string().max(50).safeParse(phone);
  if (!id.success || !tel.success) return null;
  // Tìm khách song song với xác thực (chỉ đọc); token sai → bỏ kết quả.
  const row = findLeadRow(id.data, tel.data);
  row.catch(() => {});
  if (!(await leadUser(token))) return null;
  const data = await row;
  if (!data) return null;

  // Quan hệ nhiều-1 nên PostgREST trả object (type suy ra mảng do client không typed).
  const staff = data.staff as unknown as
    | { user_name: string; avatar_url: string | null }
    | null;
  return {
    stage: data.stage ?? "",
    staff_id: data.staff_id ?? "",
    staff_name: staff?.user_name ?? "",
    staff_avatar: staff?.avatar_url ?? null,
    // numeric về dạng string qua PostgREST.
    deposit_amount: data.deposit_amount == null ? null : Number(data.deposit_amount),
    payment_confirm_url: data.payment_confirm_url ?? null,
    payment_confirm_preview: data.payment_confirm_url && (await signCustomerFile(data.payment_confirm_url)),
    region_code: data.region_code ?? "",
    address_detail: data.address_detail ?? "",
    follow_up_at: data.follow_up_at ?? null,
    service_categories: data.service_categories ?? [],
    voucher: rowVoucher(data),
  };
}

/**
 * Nút "Generate voucher" ở lead-form: khách đã có trong CRM → 1 mã Telesales / khách (bảng `vouchers`, người tạo = tài khoản đăng nhập).
 * Đã có mã (bất kỳ ngày) → trả mã cũ: quá ngày phát tự thành tiền xe 300k. Khách đã dùng voucher cho thẻ chưa huỷ → lỗi.
 */
export async function generateLeadVoucher(token: string, customerId: string, phone = ""): Promise<{ voucher?: LeadVoucher; error?: string }> {
  const id = z.string().trim().max(200).safeParse(customerId);
  const tel = z.string().max(50).safeParse(phone);
  const t = await getTranslations("leadForm");
  if (!id.success || !tel.success) return { error: t("voucherNoCustomer") };
  try {
    // Đọc khách song song xác thực; chỉ ghi sau khi đã xác thực.
    const rowP = findLeadRow(id.data, tel.data);
    rowP.catch(() => {});
    const user = await leadUser(token);
    if (!user) return { error: t("loginForbidden") };
    const db = createAdminClient();
    const row = await rowP;
    if (!row) return { error: t("voucherNoCustomer") };
    const existing = rowVoucher(row);
    if (existing) return { voucher: existing };

    const { data: used, error: usedError } = await db.from("treatment_cards").select("id")
      .eq("customer_id", row.id).not("voucher_code", "is", null).is("cancelled_at", null).limit(1);
    if (usedError) throw usedError;
    if (used.length) return { error: t("voucherAlreadyUsed") };

    // Unique (customer_id) where kind = telesales: 2 lần bấm song song không ra 2 mã — trùng thì đọc lại mã đã ghi.
    const day = today();
    for (let i = 0; i < 3; i++) {
      const code = newVoucherCode();
      const { error } = await db.from("vouchers")
        .insert({ code, customer_id: row.id, kind: "telesales", issued_on: day, created_by: user.id });
      if (!error) return { voucher: { code, date: day } };
      if (error.code !== "23505") throw error;
      const again = await telesalesVoucher(row.id);
      if (again) return { voucher: again };
      // trùng mã (rất hiếm) → sinh lại
    }
    return { error: t("voucherNoCustomer") };
  } catch (e) {
    return { error: normalizeError(e).message };
  }
}

export async function submitLead(
  token: string,
  input: LeadInput,
  mode: LeadMode,
): Promise<{ error?: string }> {
  const user = await leadUser(token);
  if (!user) return { error: (await getTranslations("leadForm"))("loginForbidden") };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: await te("badData") };
  const d = parsed.data;
  if (d.website) return {};
  const source = leadSource(d.thread?.link); // tự tính: hội thoại WA → WA, còn lại IG
  if (!d.phone && !phoneOptional(source)) return { error: await te("phoneRequired") };
  const notes: CustomerNote[] = d.note
    ? [{ text: d.note, at: new Date().toISOString(), by: user.user_name || "Form SMAX" }]
    : [];

  try {
    const supabase = createAdminClient(user.id);
    // Bản chụp 30 tin SMAX (dữ liệu AI GĐ2 + dự phòng) — chạy song song; SMAX lỗi thì bỏ qua, không chặn lead.
    const snapshot = fetchThreadMessages(d.thread?.link, 30)
      .then((m) => ({ smax_messages: m, smax_messages_at: new Date().toISOString() }))
      .catch(() => ({}));
    const current = await findLeadRow(d.customer_id, d.phone);
    if (mode === "create" && current) {
      return { error: await te("customerExists") };
    }
    if (mode === "update" && !current) {
      return { error: await te("customerMissing") };
    }
    // Cập nhật: không đổi sang SĐT đang thuộc khách khác (tạo mới đã dò theo SĐT ở trên).
    const owner = current && (await phoneOwner(supabase, d.phone, current.id));
    if (owner) return { error: (await getTranslations("appointments"))("phoneExists", { name: owner }) };

    // Stage bắt buộc chọn (không còn mặc định "Khách mới").
    if (!isStage(d.stage)) return { error: await te("statusRequired") };
    // Telesales = tài khoản đăng nhập. Cập nhật khách đã có người phụ trách → giữ người cũ (không giành khách).
    const staffId = current?.staff_id ?? user.id;
    // Tiềm năng / Cân nhắc: bắt buộc lịch nhắc follow-up, không tạo lịch hẹn tới chi nhánh.
    // Stage khác: có thể kèm lịch hẹn; vừa chọn Booking thì bắt buộc.
    const followUp = isFollowUpStage(d.stage);
    if (followUp && !d.follow_up_at) return { error: await te("reminderRequired") };
    const appointment = followUp ? null : (d.appointment ?? null);
    if (needsAppointment(d.stage, current?.stage) && !appointment)
      return { error: await te("appointmentRequired") };
    if (needsServiceGroup(d.stage) && d.service_categories.length === 0)
      return { error: await te("serviceGroupRequired") };
    const insertAppointment = (customerId: string) =>
      supabase.from("clinic_appointments").insert({
        customer_id: customerId,
        scheduled_at: appointment!.scheduled_at,
        checked_in: false,
        service_categories: d.service_categories,
        staff_id: staffId,
        created_by: user.id,
      }).select("id").single();
    const stage = d.stage;
    // Trường theo kênh SMAX (hội thoại đang mở).
    const channel = {
      smax_customer_id: d.customer_id || null,
      source,
      social_name: d.social_name || null,
      picture: d.picture || null,
      tags: d.tags,
      thread: d.thread,
      // Payload hỏng/thiếu → null: không ghi đè smax_data đang có khi cập nhật.
      ...(d.smax_data ? { smax_data: d.smax_data } : {}),
    };
    // Khách tìm theo SĐT đã gắn kênh khác (vd IG → WA) → giữ kênh nhắn trước, chỉ ghi trường CRM.
    const keepChannel = !!current?.viaPhone && current.smax_customer_id !== null;
    // …nhưng hội thoại đang mở thuộc kênh khác → lưu làm kênh thứ hai (ô Nguồn hiện 2 hàng).
    const smaxCustomer = d.smax_data?.customer as { instagram?: { username?: unknown } } | undefined;
    const otherChannel = keepChannel && current.source && current.source !== source
      ? { other_channel: { source, link: d.thread?.link ?? null, username: instagramUsername(smaxCustomer?.instagram?.username) } }
      : {};
    const snap = await snapshot;
    // Thông tin khách gửi Meta để khớp (ngoài SĐT + id).
    const meta = { full_name: d.full_name, ...regionNames(d.region_code) };
    const customer = {
      full_name: d.full_name,
      // Cập nhật mà để trống SĐT → giữ SĐT đang có (form không điền sẵn SĐT từ CRM).
      ...(d.phone || mode === "create" ? { phone: d.phone } : {}),
      stage,
      staff_id: staffId,
      region_code: d.region_code || null,
      ...(d.address_detail !== undefined ? { address_detail: d.address_detail || null } : {}),
      // Chỉ ghi khi đang ở "deposited" và có nhập — còn lại giữ tiền cọc cũ trong CRM.
      ...(stage === "deposited" && d.deposit_amount != null
        ? { deposit_amount: d.deposit_amount }
        : {}),
      ...(d.payment_confirm_url !== undefined
        ? { payment_confirm_url: d.payment_confirm_url }
        : {}),
      ...(followUp ? { follow_up_at: new Date(d.follow_up_at!).toISOString() } : {}),
      // Để trống (stage không bắt buộc) → giữ nhóm dịch vụ cũ trong CRM.
      ...(d.service_categories.length ? { service_categories: d.service_categories } : {}),
      ...snap,
    };

    if (mode === "create") {
      const { data: created, error } = await supabase
        .from("customers")
        .insert({
          ...channel,
          ...customer,
          notes,
          // Chỉ đặt lúc tạo — cập nhật giữ ngày liên hệ đầu tiên.
          first_contact: today(),
        })
        .select("id")
        .single();
      if (error) throw error;

      if (appointment) {
        const { data: appt, error: apptError } = await insertAppointment(created.id);
        if (apptError) {
          // Không để khách Booking mà không có lịch: gỡ khách vừa tạo rồi báo lỗi.
          await supabase.from("customers").delete().eq("id", created.id);
          throw apptError;
        }
        after(() => sendMetaEvent("Schedule", appt.id, { id: created.id, phone: d.phone, ...meta }));
      }
      // Meta (chạy nền, sau khi chắc khách đã lưu): có SĐT → khách tiềm năng (WA: stage từ Tiềm năng trở lên).
      if (isMetaLead(source, stage)) after(() => sendMetaEvent("Lead", created.id, { id: created.id, phone: d.phone, ...meta }));
      // Khách mới có tin SMAX → tự tóm tắt AI sau khi đã trả kết quả cho form (không bắt Telesales chờ).
      if ("smax_messages" in snap && snap.smax_messages.length && process.env.ANTHROPIC_API_KEY) {
        after(() => autoSummarize(created.id, snap.smax_messages, user.id));
      }
    } else {
      const row = current!;
      // Tạo lịch TRƯỚC khi đổi stage: lịch lỗi thì khách giữ nguyên, không thành Booking mà thiếu lịch.
      const phone = d.phone || row.phone;
      let apptId: string | null = null;
      if (appointment) {
        const { data: appt, error: apptError } = await insertAppointment(row.id);
        if (apptError) throw apptError;
        apptId = appt.id;
      }

      const { error } = await supabase
        .from("customers")
        .update({
          ...(keepChannel ? otherChannel : channel),
          ...customer,
        })
        .eq("id", row.id);
      if (error) {
        // Lưu khách lỗi → gỡ lịch vừa tạo, không để lịch mồ côi (gửi lại form sẽ báo trùng lịch).
        if (apptId) {
          const { error: undoError } = await supabase.from("clinic_appointments")
            .update({ deleted_at: new Date().toISOString() }).eq("id", apptId);
          if (undoError) console.error("[lead-form] Gỡ lịch vừa tạo lỗi:", apptId, undoError.message);
        }
        throw error;
      }
      // Meta: chỉ báo đặt lịch khi cả khách và lịch đã lưu.
      if (apptId) after(() => sendMetaEvent("Schedule", apptId, { id: row.id, phone, ...meta }));
      // Nối ghi chú nguyên tử (không ghi đè mảng đọc lúc đầu → không mất ghi chú NV vừa thêm ở CRM).
      if (notes.length) await appendNotes(supabase, { table: "customers", column: "notes" }, row.id, notes);
      // Vừa thành khách tiềm năng với Meta → gửi Lead 1 lần: IG trước chưa có SĐT nay có;
      // WA đổi từ Đang tư vấn / Cân nhắc lên Tiềm năng trở lên.
      const wasLead = !!row.phone && isMetaLead(row.source, row.stage);
      const isLead = !!phone && isMetaLead(keepChannel ? row.source : source, stage);
      if (isLead && !wasLead) after(() => sendMetaEvent("Lead", row.id, { id: row.id, phone, ...meta }));
    }
    if (appointment) revalidatePath("/appointments");
    if (followUp) revalidatePath("/customers/potential");
    return {};
  } catch (e) {
    const dup = duplicateKey(e);
    if (dup) return { error: (await getTranslations("appointments"))(dup) };
    // Trigger DB: cọc (nguồn duy nhất customers.deposit_amount) không thấp hơn phần đã trừ vào thẻ.
    if (normalizeError(e).message.includes("deposit_below_used")) return { error: (await getTranslations("appointments"))("depositBelowUsed") };
    return { error: normalizeError(e).message };
  }
}

/** Tóm tắt AI + điền chân dung khách vừa tạo từ lead-form (chạy nền). Lỗi chỉ ghi log — vẫn bấm "Tóm tắt bằng AI" ở popup 360° được. */
async function autoSummarize(customerId: string, messages: ChatMessage[], staffId: string) {
  try {
    await summarizeAndSave(createAdminClient(), customerId, messages, staffId);
  } catch (e) {
    console.error("[lead-form] Tự tóm tắt AI lỗi:", normalizeError(e).message);
  }
}

// Lỗi 23505 → câu báo theo unique index bị trùng (Postgres ghi tên index trong message).
const UNIQUE_MESSAGES = {
  clinic_appointments_customer_time_idx: "duplicate",
  customers_phone_active_uidx: "phoneTaken",
  customers_phone_digits_uidx: "phoneTaken",
  customers_smax_customer_id_uidx: "smaxTaken",
} as const;
function duplicateKey(e: unknown): (typeof UNIQUE_MESSAGES)[keyof typeof UNIQUE_MESSAGES] | "duplicateRecord" | null {
  if (!e || typeof e !== "object" || !("code" in e) || e.code !== "23505") return null;
  const text = `${"message" in e ? e.message : ""} ${"details" in e ? e.details : ""}`;
  const hit = Object.entries(UNIQUE_MESSAGES).find(([name]) => text.includes(name));
  return hit ? hit[1] : "duplicateRecord";
}
