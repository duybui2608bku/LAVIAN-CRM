import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isMetaLead } from "@/lib/customer-options";
import { regionNames } from "@/lib/id-regions";
import { sendMetaEvent, type MetaEventName } from "@/lib/meta-capi";

/** Đọc SĐT / tên / vùng của khách rồi gửi sự kiện Meta — gọi trong `after()`; lỗi chỉ log. */
export async function sendCustomerMetaEvent(db: SupabaseClient, name: MetaEventName, id: string, customerId: string, value?: number) {
  const { data, error } = await db.from("customers").select("phone, full_name, region_code").eq("id", customerId).single();
  if (error) return console.error(`[meta-capi] ${name} đọc khách lỗi:`, error.message);
  await sendMetaEvent(name, id, { id: customerId, phone: data.phone, full_name: data.full_name, ...regionNames(data.region_code) }, value);
}

/** Phần thông tin khách quyết định có là khách tiềm năng (Lead) với Meta không. */
export type LeadState = { phone: string | null; source: string | null; stage: string | null };

const isLead = (c: LeadState) => !!c.phone?.trim() && isMetaLead(c.source, c.stage);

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
