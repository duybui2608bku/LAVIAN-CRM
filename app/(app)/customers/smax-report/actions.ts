"use server";

import { requirePermission } from "@/lib/auth";
import { normalizeError } from "@/lib/errors";
import { rangeError } from "@/lib/reports";
import { buildInboxReport, createdIn, staffAvatars, untilToday, type InboxReport } from "@/lib/smax-inbox";
import { fetchIgByPhone, fetchInboxThreads } from "@/lib/smax-threads";
import { createClient } from "@/lib/supabase/server";
import { te } from "@/lib/errors/translate";

const MAX_DAYS = 31;

type Result<T> = { data: T | null; avatars?: Record<string, string | null>; error?: string };

/** Avatar CRM của Telesales theo tag tên SMAX — lỗi thì bỏ qua (dùng ảnh mặc định). */
async function loadAvatars() {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("user_name, avatar_url").not("avatar_url", "is", null);
  return staffAvatars(data ?? []);
}

/** Kiểm quyền + khoảng ngày WIB `YYYY-MM-DD`, rồi lấy hội thoại + tính báo cáo (`build`). */
async function withRange<T>(from: string, to: string, build: () => Promise<T>): Promise<Result<T>> {
  await requirePermission("customers.view");
  const badRange = rangeError(from, to, MAX_DAYS);
  const error = badRange ? await te(...badRange) : null;
  if (error) return { data: null, error };
  const [data, avatars] = await Promise.allSettled([build(), loadAvatars()]);
  if (data.status === "rejected") return { data: null, error: normalizeError(data.reason).message };
  return { data: data.value, avatars: avatars.status === "fulfilled" ? avatars.value : undefined };
}

export type SmaxReport = { inbox: InboxReport };

/**
 * Báo cáo Smax (khách mới + khách cũ quay lại) theo khoảng ngày — 1 lượt tải hội thoại.
 * Hội thoại cache 2 phút (dùng chung Marketing); `fresh` (nút Làm mới) tải lại từ SMAX.
 */
export async function getSmaxReport(from: string, to: string, fresh = false): Promise<Result<SmaxReport>> {
  return withRange(from, to, async () => {
    // 1 lượt tải theo tin nhắn; khách mới lọc từ đó theo ngày tạo (`createdIn`).
    const activeP = fetchInboxThreads(from, untilToday(to), {}, fresh === true);
    // Khách IG chuyển sang WA → gộp theo SĐT (1 người, kênh = bên nhắn trước).
    const [active, igByPhone] = await Promise.all([activeP, fetchIgByPhone(from, [activeP])]);
    return {
      inbox: buildInboxReport(createdIn(active, from, to), active, from, to, igByPhone),
    };
  });
}
