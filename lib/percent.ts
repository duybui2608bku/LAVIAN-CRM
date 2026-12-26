/**
 * Tỉ lệ (0,121) → phần trăm nguyên, luôn làm tròn lên: "13%" (chủ dự án chốt 26/12/2026). Dùng cho mọi phần trăm trên màn hình.
 * Trừ 1e-9 để sai số số thực không đẩy số tròn lên 1 (0,07 * 100 = 7.000000000000001). Số âm làm tròn ra xa 0.
 */
export function formatPct(share: number, locale: string): string {
  const n = Math.sign(share) * Math.ceil(Math.abs(share) * 100 - 1e-9) + 0; // + 0: tránh "-0"
  return `${n.toLocaleString(locale)}%`;
}
