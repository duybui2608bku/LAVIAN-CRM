import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { TELESALES_DEPARTMENTS } from "@/types/user";

/** Người đang dùng lead-form: Telesales / Telesales Leader / admin đang làm việc. */
export type LeadUser = { id: string; user_name: string; avatar_url: string | null };

/** `sub` trong payload JWT — CHƯA kiểm chữ ký, chỉ để đọc hồ sơ song song với `getUser`. */
function unverifiedSub(token: string): string | null {
  try {
    const sub = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString()).sub;
    return typeof sub === "string" ? sub : null;
  } catch {
    return null;
  }
}

/**
 * Xác thực access token lead-form (iframe SMAX khác site → không có cookie, client gửi token kèm mỗi action).
 * `getUser` hỏi Auth server nên token đã đăng xuất / user bị xoá không qua được. Sai / không đủ quyền → null.
 * Hồ sơ đọc song song (theo `sub` chưa kiểm), chỉ nhận khi trùng user `getUser` đã xác thực.
 */
export async function leadUser(token: unknown): Promise<LeadUser | null> {
  if (typeof token !== "string" || !token || token.length > 4096) return null;
  const sub = unverifiedSub(token);
  if (!sub) return null;
  const db = createAdminClient();
  const [{ data: auth, error }, { data: p }] = await Promise.all([
    db.auth.getUser(token),
    db.from("profiles").select("id, user_name, avatar_url, role, department, status").eq("id", sub).maybeSingle(),
  ]);
  if (error || !auth.user || !p || p.id !== auth.user.id || p.status !== "active") return null;
  if (p.role !== "admin" && !TELESALES_DEPARTMENTS.includes(p.department ?? "")) return null;
  return { id: p.id, user_name: p.user_name, avatar_url: p.avatar_url };
}
