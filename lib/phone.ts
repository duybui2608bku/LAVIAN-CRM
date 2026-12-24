/** Dùng khi đang gõ: chỉ bỏ dấu "+", giữ nguyên phần còn lại. */
export function normalizePhone(value: string): string {
  return value.replace(/\+/g, "").trim();
}

/** Chữ đang gõ ở ô tìm là SĐT (có số, chỉ gồm số / khoảng trắng / `+ ( ) . -`) → SĐT để điền form; không phải → null. */
export function phoneQuery(text: string): string | null {
  return /^[\d\s+().-]*\d[\d\s+().-]*$/.test(text) ? normalizePhone(text.replace(/[().]/g, "")) : null;
}

/** SĐT hợp lệ: chỉ gồm chữ số, khoảng trắng, "-" (dấu "+" được bỏ qua) và có ít nhất 1 số. */
export function isValidPhone(value: string): boolean {
  return /^[\d\s-]*\d[\d\s-]*$/.test(normalizePhone(value));
}

/**
 * Chuẩn hoá số di động Indonesia khi lưu: đầu "62" → "0", thiếu "0" thì thêm,
 * nhóm 4-4-còn lại (vd 0812-0000-1243, 0811-0000-23558, 0811-0000-970).
 * Không phải số di động Indonesia (sau chuẩn hoá không có đầu số 08x hợp lệ, hoặc
 * không đủ 10–13 số) → giữ nguyên như normalizePhone.
 */
export function formatPhone(value: string): string {
  const raw = normalizePhone(value);
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("62")) d = d.slice(2);
  if (!d.startsWith("0")) d = `0${d}`;
  // Đầu số di động Indonesia: 081x/082x/083x/085x/087x/088x/089x (không có 084/086).
  if (!/^08[1235789]/.test(d) || d.length < 10 || d.length > 13) return raw;
  const mid = Math.min(4, Math.ceil((d.length - 4) / 2));
  return `${d.slice(0, 4)}-${d.slice(4, 4 + mid)}-${d.slice(4 + mid)}`;
}

/**
 * SĐT điền sẵn ở lead form: hội thoại WhatsApp riêng → số đang chat. `phone` của SMAX lấy từ số khách gõ trong tin
 * (có khi là số của Lavian) nên chỉ dùng cho Instagram, nhóm, tài khoản ẩn số (`@lid`).
 */
export function smaxPhone(customer: { phone?: unknown; whatsappweb?: { id?: unknown } | null }): string {
  const wa = /^(\d+)@s\.whatsapp\.net$/.exec(String(customer.whatsappweb?.id ?? ""))?.[1];
  return formatPhone(wa ?? String(customer.phone ?? ""));
}
