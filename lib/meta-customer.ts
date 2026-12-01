import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { regionNames } from "@/lib/id-regions";
import { sendMetaEvent, type MetaEventName } from "@/lib/meta-capi";

/** Đọc SĐT / tên / vùng của khách rồi gửi sự kiện Meta — gọi trong `after()`; lỗi chỉ log. */
export async function sendCustomerMetaEvent(db: SupabaseClient, name: MetaEventName, id: string, customerId: string, value?: number) {
  const { data, error } = await db.from("customers").select("phone, full_name, region_code").eq("id", customerId).single();
  if (error) return console.error(`[meta-capi] ${name} đọc khách lỗi:`, error.message);
  await sendMetaEvent(name, id, { id: customerId, phone: data.phone, full_name: data.full_name, ...regionNames(data.region_code) }, value);
}
