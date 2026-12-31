/**
 * Chuyển `Date` → chuỗi `YYYY-MM-DD` theo GIỜ ĐỊA PHƯƠNG.
 * ponytail: đọc Date bằng thành phần local (không qua ISO/UTC) để tránh
 *           lệch 1 ngày ở các timezone âm khi người dùng chọn lịch.
 */

/** Format Date → `YYYY-MM-DD` theo local. undefined → "". */
export function formatISODate(d?: Date | null): string {
  if (!d) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
