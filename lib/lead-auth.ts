import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { TELESALES_DEPARTMENTS } from "@/types/user";

/** Người đang dùng lead-form: Telesales / Telesales Leader / admin đang làm việc. */
export type LeadUser = { id: string; user_name: string; avatar_url: string | null };

/**
 * Xác thực access token lead-form (iframe SMAX khác site → không có cookie, client gửi token kèm mỗi action).
 * `getUser` hỏi Auth server nên token đã đăng xuất / user bị xoá không qua được. Sai / không đủ quyền → null.
 */
export async function leadUser(token: unknown): Promise<LeadUser | null> {
  if (typeof token !== "string" || !token || token.length > 4096) return null;
  const db = createAdminClient();
  const { data: auth, error } = await db.auth.getUser(token);
  if (error || !auth.user) return null;
  const { data: p } = await db.from("profiles").select("id, user_name, avatar_url, role, department, status")
    .eq("id", auth.user.id).maybeSingle();
  if (!p || p.status !== "active") return null;
  if (p.role !== "admin" && !TELESALES_DEPARTMENTS.includes(p.department ?? "")) return null;
  return { id: p.id, user_name: p.user_name, avatar_url: p.avatar_url };
}
