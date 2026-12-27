import { redirect } from "next/navigation";
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors";
import { canEnter } from "@/lib/menu";
import { effectivePermissions, type Permission } from "@/lib/permissions";
import { te } from "@/lib/errors/translate";
import type { Profile } from "@/types/user";

export type CurrentProfile = Profile & { permissions: Permission[] };

/**
 * Hồ sơ của người dùng đang đăng nhập (null nếu chưa đăng nhập).
 * - `getClaims()` xác thực JWT tại chỗ (khoá ký bất đối xứng) thay vì `getUser()`
 *   đi mạng tới Auth server mỗi lần — nhanh hơn 1 round-trip.
 * - `cache()`: layout + page + action trong cùng request dùng chung 1 lần đọc.
 */
export const getCurrentProfile = cache(async (): Promise<CurrentProfile | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("*, access:department_permissions(permissions)")
    .eq("id", userId)
    .maybeSingle();
  // DB lỗi ≠ không có quyền: ném để hiện trang lỗi + Thử lại, không trả null (null = chưa đăng nhập).
  if (error) throw new AppError(error.message, { code: error.code, cause: error });
  if (!data) return null;

  // Quyền đi kèm cùng query (FK profiles.department → department_permissions).
  const { access, ...profile } = data as Profile & { access: { permissions: string[] } | null };
  // Kiêm nhiệm: cộng quyền của bộ phận thứ hai (khớp has_permission trong DB).
  let granted = access?.permissions ?? [];
  if (profile.extra_department) {
    const extra = await supabase.from("department_permissions").select("permissions").eq("department", profile.extra_department).maybeSingle();
    if (extra.error) throw new AppError(extra.error.message, { code: extra.error.code, cause: extra.error });
    granted = [...granted, ...((extra.data?.permissions as string[] | undefined) ?? [])];
  }
  // Tài khoản bị khoá không có quyền nào (khớp has_permission trong DB).
  return { ...profile, permissions: profile.status === "active" ? effectivePermissions(profile.role, granted) : [] };
});

/**
 * Cổng của mỗi trang trong app/(app): gọi đầu trang với đường dẫn của trang (lib/open-page.test.ts bắt trang nào quên).
 * Kiểm ở đây chứ không ở proxy.ts: proxy chạy xa DB (~440 ms mỗi lượt); cũng không ở layout: layout không chạy lại khi chuyển trang.
 * Bị khoá / không có hồ sơ → /banned (không về /login: còn phiên nên proxy đẩy ngược lại "/"). Không có quyền → "/".
 */
export async function openPage(path: string): Promise<CurrentProfile> {
  const profile = await getCurrentProfile();
  if (profile?.status !== "active") redirect("/banned");
  if (!canEnter(path, profile)) redirect("/");
  return profile;
}

const forbidden = async () =>
  new AppError(await te("forbidden"), { code: "FORBIDDEN", status: 403 });

/** Chỉ cần đăng nhập bằng tài khoản đang hoạt động (không đòi quyền riêng). */
export async function requireActive(): Promise<CurrentProfile> {
  const profile = await getCurrentProfile();
  if (profile?.status !== "active") throw new AppError(await te("login"), { code: "UNAUTHENTICATED", status: 401 });
  return profile;
}

/** Chặn thao tác nếu user (đang hoạt động) thiếu quyền `key`. Dùng đầu Server Action / page. */
export async function requirePermission(key: Permission): Promise<CurrentProfile> {
  const profile = await getCurrentProfile();
  if (profile?.status !== "active" || !profile.permissions.includes(key)) throw await forbidden();
  return profile;
}

/** Như requirePermission nhưng chỉ cần 1 trong các quyền `keys`. */
export async function requireAnyPermission(...keys: Permission[]): Promise<CurrentProfile> {
  const profile = await getCurrentProfile();
  if (profile?.status !== "active" || !keys.some((k) => profile.permissions.includes(k))) throw await forbidden();
  return profile;
}

/** Chặn thao tác nếu người gọi không phải admin đang hoạt động. Dùng đầu mỗi Server Action admin. */
export async function requireAdmin(): Promise<CurrentProfile> {
  const profile = await getCurrentProfile();
  if (profile?.status !== "active" || profile.role !== "admin") throw await forbidden();
  return profile;
}
