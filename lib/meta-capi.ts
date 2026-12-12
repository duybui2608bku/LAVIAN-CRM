/**
 * Gửi sự kiện CRM lên Meta Conversions API (dataset "LAVIAN CRM Offline - GOMI 01") — CHỈ server
 * (env `META_DATASET_ID`, `META_CAPI_TOKEN`). Lead = khách có SĐT lần đầu, Schedule = lịch hẹn mới.
 * Meta tự khớp thông tin khách (SĐT, tên, vùng…) với người đã xem / bấm QC để gán về chiến dịch;
 * không phân biệt kênh IG / WA. Gửi mọi trường CRM có để tăng tỉ lệ khớp.
 */
import { createHash } from "node:crypto";

const API = "https://graph.facebook.com/v25.0";

/** Lead = có SĐT, Schedule = đặt lịch, ShowUp (tùy chỉnh) = khách đến, Purchase = mua thẻ (kèm giá trị IDR). */
export type MetaEventName = "Lead" | "Schedule" | "ShowUp" | "Purchase";
/** Thông tin khách để khớp; `city` / `province` = tên vùng (`regionNames`). */
export type MetaCustomer = { id: string; phone: string | null; full_name?: string | null; city?: string; province?: string };

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/**
 * SĐT dạng Meta: chỉ số, có mã nước, không số 0 đầu. "0812-…" (số nội địa Indonesia) → "62812…";
 * "00<mã nước>…" (gọi quốc tế) → bỏ các số 0 đầu.
 */
export function metaPhone(phone: string): string {
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("00")) return d.replace(/^0+/, "");
  return d.startsWith("0") ? `62${d.slice(1)}` : d;
}

/** Chuẩn Meta cho tên / vùng: chữ thường, bỏ dấu câu + khoảng trắng, GIỮ chữ có dấu (UTF-8, vd "Valéry" → "valéry"). */
export function metaText(s: string): string {
  return s.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/** Tên vùng Kemendagri → tên thường gọi: bỏ "Kota/Kabupaten (Administrasi)", "Daerah Khusus Ibukota"… */
export function metaRegion(name: string): string {
  return metaText(
    name
      .replace(/^(kota|kabupaten)\s+(administrasi\s+)?/i, "")
      .replace(/^(daerah khusus ibukota|daerah khusus|daerah istimewa|provinsi)\s+/i, ""),
  );
}

/** Họ tên → tên (chữ đầu) + họ (chữ cuối, nếu có hơn 1 chữ). */
function nameParts(full: string): { fn?: string; ln?: string } {
  const words = full.trim().split(/\s+/).map(metaText).filter(Boolean);
  if (!words.length) return {};
  return words.length > 1 ? { fn: words[0], ln: words.at(-1) } : { fn: words[0] };
}

/** Mã cố định theo sự kiện + id → Meta bỏ trùng theo mã này, CRM cũng dùng làm khoá bảng `meta_events`. */
export const metaEventId = (name: MetaEventName, id: string) => `${name.toLowerCase()}-${id}`;

/** `value` (IDR) chỉ có ở Purchase. */
export function metaEvent(name: MetaEventName, id: string, c: MetaCustomer, now = Date.now(), value?: number) {
  const ph = c.phone ? metaPhone(c.phone) : "";
  const { fn, ln } = nameParts(c.full_name ?? "");
  const ct = c.city ? metaRegion(c.city) : "";
  const st = c.province ? metaRegion(c.province) : "";
  const hashed = (v: string | undefined) => (v ? [sha256(v)] : undefined);
  const eventId = metaEventId(name, id);
  return {
    event_name: name,
    event_time: Math.floor(now / 1000),
    event_id: eventId,
    // Ads Manager chỉ tính vào cột "… offline" khi action_source = physical_store ("chat" bị xếp kênh web
    // → không có số offline). Sự kiện offline bỏ trùng theo order_id, không theo event_id.
    action_source: "physical_store",
    custom_data: value === undefined ? { order_id: eventId } : { order_id: eventId, value, currency: "IDR" },
    // undefined bị JSON bỏ qua → chỉ gửi trường có dữ liệu.
    user_data: {
      ph: hashed(ph),
      fn: hashed(fn),
      ln: hashed(ln),
      ct: hashed(ct),
      st: hashed(st),
      // Chỉ số Indonesia (62…) mới chắc nước; số ngoại (60…, 65…) bỏ trống thay vì gán sai "id".
      country: hashed(ph.startsWith("62") ? "id" : undefined),
      external_id: hashed(c.id),
    },
  };
}

export type MetaSendResult = { status: "sent" | "failed" | "skipped"; error: string | null };

/** Gửi 1 sự kiện lên Meta, không ném lỗi: thiếu cấu hình → skipped, Meta từ chối / không trả lời → failed kèm lý do. */
export async function postMetaEvent(event: ReturnType<typeof metaEvent>): Promise<MetaSendResult> {
  const dataset = process.env.META_DATASET_ID;
  const token = process.env.META_CAPI_TOKEN;
  if (!dataset || !token) return { status: "skipped", error: "META_DATASET_ID / META_CAPI_TOKEN" };
  try {
    const res = await fetch(`${API}/${dataset}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: [event] }),
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) return { status: "sent", error: null };
    const err = ((await res.json().catch(() => null)) as { error?: { message?: string; error_user_msg?: string } } | null)?.error;
    return { status: "failed", error: [`Meta ${res.status}`, err?.message, err?.error_user_msg].filter(Boolean).join(" — ").slice(0, 300) };
  } catch (e) {
    return { status: "failed", error: e instanceof Error ? e.message : String(e) };
  }
}
