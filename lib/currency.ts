export const IDR_CURRENCY = "IDR";

export function formatRupiah(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: IDR_CURRENCY,
    maximumFractionDigits: 0,
  }).format(value);
}

export function sanitizeCurrencyInput(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.replace(/^0+(?=\d)/, "");
}

/** Số tiền không ký hiệu tiền tệ: 1500000 → "1.500.000". */
export function formatIdr(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "";
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(value);
}

/** Tỷ giá quy đổi tham khảo: 1 IDR ≈ 1,6 VND (12/2026). Đổi số này khi tỷ giá lệch nhiều. */
export const IDR_TO_VND = 1.6;
export type ReportCurrency = "IDR" | "VND";
/** Tiền hiển thị theo ngôn ngữ, chung cả CRM (component dùng `useMoney`): tiếng Việt → VND, còn lại → Rupiah. */
export const reportCurrency = (locale: string): ReportCurrency => (locale === "vi" ? "VND" : "IDR");
/** Quy đổi IDR ↔ VND, không làm tròn; tiền khác → null (không có tỷ giá). */
export const convertMoney = (value: number | null, from: string | null | undefined, to: ReportCurrency) =>
  value == null ? null : from === to ? value
    : from === IDR_CURRENCY ? value * IDR_TO_VND
    : from === "VND" ? value / IDR_TO_VND : null;
/** Rupiah → chuỗi tiền theo loại tiền đang hiển thị. */
export const formatFromIdr = (idr: number | null | undefined, to: ReportCurrency) =>
  to === "VND" ? formatVnd(idr == null ? idr : idr * IDR_TO_VND) : formatRupiah(idr);
/** Rupiah viết gọn theo ngôn ngữ: 125.350.000 → "200,56 Tr ₫" (vi), "Rp 125,35 jt" (id), "Rp 125.35M" (en). */
export const formatCompactFromIdr = (idr: number, locale: string) => {
  const compact = (v: number) => v.toLocaleString(locale, { notation: "compact", maximumFractionDigits: 2 });
  return reportCurrency(locale) === "VND" ? `${compact(idr * IDR_TO_VND)} ₫` : `Rp ${compact(idr)}`;
};
export const idrToVnd = (idr: number) => Math.round((idr * IDR_TO_VND) / 1000) * 1000;

/** Tiền Việt: 1008000 → "1.008.000 ₫". */
export function formatVnd(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "";
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value);
}

/** Rupiah → chuỗi tiền Việt đã quy đổi (Master người Việt chỉ xem VND). */
export const toVnd = (idr: number) => formatVnd(idrToVnd(idr));
