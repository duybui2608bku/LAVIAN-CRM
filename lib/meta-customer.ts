import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isMetaLead } from "@/lib/customer-options";
import { regionNames } from "@/lib/id-regions";
import { metaEvent, metaEventId, postMetaEvent, type MetaCustomer, type MetaEventName, type MetaSendResult } from "@/lib/meta-capi";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Gửi 1 sự kiện và ghi trạng thái vào `meta_events` (gọi trong `after()`). Đã gửi được rồi → bỏ qua; khách không có SĐT
 * → Meta không khớp được, không gửi và không ghi. Gửi lại vẫn dùng giờ xảy ra ban đầu.
 * Ghi bằng client quyền server: bảng chỉ cho quản trị viên đọc, người dùng không tự ghi được.
 */
export async function sendMetaEvent(
  name: MetaEventName, id: string, customer: MetaCustomer, value?: number,
): Promise<MetaSendResult["status"] | undefined> {
  if (!customer.phone?.trim()) return;
  const db = createAdminClient();
  const eventId = metaEventId(name, id);
  const { data: old, error: readError } = await db.from("meta_events").select("status, attempts, event_time").eq("event_id", eventId).maybeSingle();
  if (readError) console.error("[meta-capi] đọc meta_events:", readError.message); // vẫn gửi: Meta tự bỏ trùng theo mã
  if (old?.status === "sent") return "sent";
  const at = old ? Date.parse(old.event_time) : Date.now();
  const save = async ({ status, error }: MetaSendResult) => {
    const { error: saveError } = await db.from("meta_events").upsert({
      event_id: eventId, event: name, customer_id: customer.id, event_time: new Date(at).toISOString(), value: value ?? null,
      status, error, attempts: (old?.attempts ?? 0) + 1, updated_at: new Date().toISOString(),
    });
    if (saveError) console.error("[meta-capi] ghi meta_events:", saveError.message);
  };
  await save({ status: "failed", error: "…" }); // ghi trước khi gửi: máy chủ tắt giữa chừng vẫn còn dấu để gửi lại
  const result = await postMetaEvent(metaEvent(name, id, customer, at, value));
  if (result.status !== "sent") console.error(`[meta-capi] ${name}: ${result.error}`);
  await save(result);
  return result.status;
}

/** Đọc SĐT / tên / vùng của khách rồi gửi sự kiện Meta — gọi trong `after()`; lỗi chỉ log. */
export async function sendCustomerMetaEvent(db: SupabaseClient, name: MetaEventName, id: string, customerId: string, value?: number) {
  const { data, error } = await db.from("customers").select("phone, full_name, region_code").eq("id", customerId).single();
  if (error) return void console.error(`[meta-capi] ${name} đọc khách lỗi:`, error.message);
  return sendMetaEvent(name, id, { id: customerId, phone: data.phone, full_name: data.full_name, ...regionNames(data.region_code) }, value);
}

/** Phần thông tin khách quyết định có là khách tiềm năng (Lead) với Meta không. */
export type LeadState = { phone: string | null; source: string | null; stage: string | null };

const isLead = (c: LeadState) => !!c.phone?.trim() && isMetaLead(c.source, c.stage);

/** Khách vừa tạo: trước đó chưa là gì → `sendLeadIfNew` xét theo trạng thái lúc tạo. */
export const NEW_LEAD: LeadState = { phone: null, source: null, stage: null };

/** Trạng thái khách TRƯỚC khi sửa — so với sau khi sửa ở `sendLeadIfNew`. */
export async function leadState(db: SupabaseClient, customerId: string): Promise<LeadState> {
  const { data, error } = await db.from("customers").select("phone, source, stage").eq("id", customerId).single();
  if (error) throw error;
  return data;
}

/**
 * Khách vừa thành tiềm năng với Meta (trước chưa, nay có: đổi stage / thêm SĐT) → gửi Lead 1 lần.
 * Gọi trong `after()`; lỗi chỉ log.
 */
export async function sendLeadIfNew(db: SupabaseClient, customerId: string, before: LeadState) {
  if (isLead(before)) return;
  const { data, error } = await db.from("customers")
    .select("phone, source, stage, full_name, region_code").eq("id", customerId).single();
  if (error) return console.error("[meta-capi] Lead đọc khách lỗi:", error.message);
  if (!isLead(data)) return;
  await sendMetaEvent("Lead", customerId, { id: customerId, phone: data.phone, full_name: data.full_name, ...regionNames(data.region_code) });
}
