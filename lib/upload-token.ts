// Token cho trang lead-form (khách chưa đăng nhập) được upload ảnh: `<hạn ms>.<HMAC-SHA256>`, hạn 24h.
// Ký bằng SUPABASE_SECRET_KEY (server-only, sẵn có) — HMAC không làm lộ khoá. Chỉ import ở server.
import { createHmac, timingSafeEqual } from "node:crypto";

export const UPLOAD_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

const sign = (secret: string, exp: number) =>
  createHmac("sha256", secret).update(`lead-upload:${exp}`).digest("base64url");

export function createUploadToken(secret: string, now = Date.now()): string {
  const exp = now + UPLOAD_TOKEN_TTL_MS;
  return `${exp}.${sign(secret, exp)}`;
}

export function verifyUploadToken(token: string, secret: string, now = Date.now()): boolean {
  const [expStr, sig] = token.split(".");
  const exp = Number(expStr);
  if (!sig || !Number.isSafeInteger(exp) || exp < now || exp > now + UPLOAD_TOKEN_TTL_MS) return false;
  const want = Buffer.from(sign(secret, exp));
  const got = Buffer.from(sig);
  return got.length === want.length && timingSafeEqual(got, want);
}
