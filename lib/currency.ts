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

/** Rupiah viết gọn theo ngôn ngữ giao diện: 125.350.000 → "Rp 125,35 Tr" (vi), "Rp 125,35 jt" (id), "Rp 125.35M" (en). */
export const formatRupiahCompact = (value: number, locale: string) =>
  `Rp ${value.toLocaleString(locale, { notation: "compact", maximumFractionDigits: 2 })}`;

/** Số tiền không ký hiệu tiền tệ: 1500000 → "1.500.000". */
export function formatIdr(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "";
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(value);
}

/** Tỷ giá quy đổi tham khảo: 1 IDR ≈ 1,6 VND (12/2026). Đổi số này khi tỷ giá lệch nhiều. */
export const IDR_TO_VND = 1.6;
/** Chi tiêu quảng cáo → Rupiah để chia với doanh thu; tiền khác IDR / VND → null (không có tỷ giá). */
export const adSpendToIdr = (spend: number | null, currency: string | null | undefined) =>
  spend == null ? null : currency === IDR_CURRENCY ? spend : currency === "VND" ? spend / IDR_TO_VND : null;
export const idrToVnd = (idr: number) => Math.round((idr * IDR_TO_VND) / 1000) * 1000;

/** Tiền Việt: 1008000 → "1.008.000 ₫". */
export function formatVnd(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "";
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value);
}

/** Rupiah → chuỗi tiền Việt đã quy đổi (Master người Việt chỉ xem VND). */
export const toVnd = (idr: number) => formatVnd(idrToVnd(idr));
