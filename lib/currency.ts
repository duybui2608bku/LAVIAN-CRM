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

/** Loại tiền hiển thị, chọn ở header. */
export type Currency = "IDR" | "VND";
/** Loại tiền đang chọn + tỷ giá đang dùng (1 IDR = `rate` VND). Component lấy bằng `useCurrency` / `useMoney`, server bằng `getMoney`. */
export type Money = { currency: Currency; rate: number };
export const CURRENCY_COOKIE = "currency";
export const toCurrency = (value: string | undefined): Currency => (value === "VND" ? "VND" : "IDR");

/** Tỷ giá dự phòng (28/12/2026), chỉ dùng khi chưa lần nào lấy được tỷ giá thật. */
export const FALLBACK_RATE = 1.411;
/** Số từ API tỷ giá → tỷ giá 3 số lẻ, đúng số header hiện; thiếu hoặc lệch hẳn thực tế → ném. */
export function parseRate(value: unknown): number {
  if (typeof value !== "number" || !(value > 0.5 && value < 5)) throw new Error(`Bad IDR/VND rate: ${value}`);
  return Math.round(value * 1000) / 1000;
}

/** Quy đổi IDR ↔ VND, không làm tròn; tiền khác → null (không có tỷ giá). */
export const convertMoney = (value: number | null, from: string | null | undefined, to: Currency, rate: number) =>
  value == null ? null : from === to ? value
    : from === IDR_CURRENCY ? value * rate
    : from === "VND" ? value / rate : null;
/** Rupiah → chuỗi tiền theo loại tiền đang chọn. */
export const formatFromIdr = (idr: number | null | undefined, { currency, rate }: Money) =>
  currency === "VND" ? formatVnd(idr == null ? idr : idr * rate) : formatRupiah(idr);
/** Tiền quảng cáo (gốc `from`) → loại tiền đang chọn; tiền lạ không có tỷ giá thì giữ nguyên gốc. */
export function formatAdMoney(value: number, from: string | null | undefined, locale: string, money: Money) {
  const idr = convertMoney(value, from, IDR_CURRENCY, money.rate);
  return idr != null ? formatFromIdr(idr, money)
    : new Intl.NumberFormat(locale, { ...(from && { style: "currency", currency: from }), maximumFractionDigits: 0 }).format(value);
}
/** Rupiah viết gọn: 125.350.000 → "176,87 Tr ₫" (VND, vi), "Rp 125,35 jt" (IDR, id), "Rp 125.35M" (IDR, en). */
export const formatCompactFromIdr = (idr: number, locale: string, { currency, rate }: Money) => {
  const compact = (v: number) => v.toLocaleString(locale, { notation: "compact", maximumFractionDigits: 2 });
  return currency === "VND" ? `${compact(idr * rate)} ₫` : `Rp ${compact(idr)}`;
};

/** Tiền Việt: 1008000 → "1.008.000 ₫". */
export function formatVnd(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "";
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value);
}
