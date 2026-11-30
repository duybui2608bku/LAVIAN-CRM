/**
 * Gửi sự kiện CRM lên Meta Conversions API (dataset "LAVIAN CRM Offline - GOMI 01") — CHỈ server
 * (env `META_DATASET_ID`, `META_CAPI_TOKEN`). Lead = khách có SĐT lần đầu, Schedule = lịch hẹn mới.
 * Meta tự khớp SĐT với người đã xem / bấm QC để gán về chiến dịch; không phân biệt kênh IG / WA.
 */
import { createHash } from "node:crypto";

const API = "https://graph.facebook.com/v25.0";

export type MetaEventName = "Lead" | "Schedule";

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** SĐT dạng Meta: chỉ số, có mã nước (lưu "0812-…" → "62812…"). */
export function metaPhone(phone: string): string {
  const d = phone.replace(/\D/g, "");
  return d.startsWith("0") ? `62${d.slice(1)}` : d;
}

export function metaEvent(name: MetaEventName, id: string, customerId: string, phone: string, now = Date.now()) {
  const ph = metaPhone(phone);
  return {
    event_name: name,
    event_time: Math.floor(now / 1000),
    event_id: `${name === "Lead" ? "lead" : "schedule"}-${id}`,
    action_source: "chat",
    user_data: { ph: ph ? [sha256(ph)] : [], external_id: [sha256(customerId)] },
  };
}

/** Gửi 1 sự kiện; thiếu env / khách không có SĐT → bỏ qua; Meta lỗi chỉ ghi log (gọi trong `after()`). */
export async function sendMetaEvent(name: MetaEventName, id: string, customerId: string, phone: string | null | undefined) {
  const dataset = process.env.META_DATASET_ID;
  const token = process.env.META_CAPI_TOKEN;
  if (!dataset || !token || !phone?.trim()) return;
  try {
    const res = await fetch(`${API}/${dataset}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: [metaEvent(name, id, customerId, phone)] }),
    });
    if (!res.ok) console.error(`[meta-capi] ${name} lỗi ${res.status}:`, (await res.text()).slice(0, 300));
  } catch (e) {
    console.error(`[meta-capi] ${name} lỗi:`, e instanceof Error ? e.message : e);
  }
}
