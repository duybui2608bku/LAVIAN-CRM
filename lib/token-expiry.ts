/** Số ngày còn lại của token các dịch vụ ngoài — hàm thuần (có test). Chỉ số ngày được gửi về trình duyệt, không bao giờ gửi token. */

/** Còn từ ngần này ngày trở xuống → cảnh báo quản trị viên. */
export const TOKEN_WARN_DAYS = 5;

/** `exp` (giây Unix) → số ngày trọn còn lại; âm = đã hết hạn. */
export const daysLeft = (exp: number, now = Date.now()) => Math.floor((exp * 1000 - now) / 86_400_000);

/** Đọc `exp` trong JWT (SMAX, Pancake); không phải JWT / không có hạn → null. */
export function jwtDaysLeft(token: string | undefined, now = Date.now()): number | null {
  try {
    const exp = JSON.parse(Buffer.from(token!.split(".")[1], "base64url").toString()).exp;
    return typeof exp === "number" ? daysLeft(exp, now) : null;
  } catch {
    return null;
  }
}
