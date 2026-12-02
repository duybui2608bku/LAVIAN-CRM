"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getTranslations } from "next-intl/server";
import { getCurrentProfile, requirePermission } from "@/lib/auth";
import { careDigestCounts, type CareSource } from "@/lib/care";
import { normalizeError } from "@/lib/errors";
import { appendNotes, newNote, removeNote } from "@/lib/notes";
import { todayUtc7 } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/server";

type Result<T = object> = ({ error?: undefined } & T) | { error: string };
const CUSTOMER_NOTES = { table: "customers", column: "notes" } as const;
const NOTE_TITLE = "CSKH"; // nhãn gợi ý sẵn ở ô ghi chú khách (customers.noteSuggestions)

const checkinSchema = z.object({
  customerId: z.uuid(),
  coveredUntil: z.iso.date(), // ngày tour đã làm gần nhất trên dòng đang xem
  note: z.string().trim().max(2000).default(""),
}).strict();

function revalidateCare() {
  revalidatePath("/care/cards");
  revalidatePath("/customers"); // ghi chú khách hiện ở cột / drawer khách hàng
}

/**
 * "Đã hỏi thăm": lưu 1 lượt hỏi thăm (mốc = ngày tour đã làm gần nhất) + ghi chú CSKH tuỳ chọn vào hồ sơ khách.
 * Ghi chú trước để lượt giữ `note_id` (hoàn tác gỡ cùng); lưu lượt lỗi → gỡ ghi chú vừa thêm.
 */
export async function checkinCare(input: z.input<typeof checkinSchema>): Promise<Result<{ id: string }>> {
  const t = await getTranslations("care");
  try {
    const profile = await requirePermission("care.edit");
    const { customerId, coveredUntil, note } = checkinSchema.parse(input);
    if (coveredUntil > todayUtc7()) return { error: t("error.invalid") };
    const db = await createClient();
    const added = note ? newNote({ title: NOTE_TITLE, text: note }, profile) : null;
    if (added && !(await appendNotes(db, CUSTOMER_NOTES, customerId, [added]))) return { error: t("error.customerNotFound") };
    const { data, error } = await db.from("care_checkins")
      .insert({ customer_id: customerId, covered_until: coveredUntil, note_id: added?.id ?? null })
      .select("id").single();
    if (error) {
      if (added) await removeNote(db, CUSTOMER_NOTES, customerId, added.id).catch(() => undefined);
      throw error;
    }
    revalidateCare();
    return { id: data.id as string };
  } catch (e) {
    return { error: normalizeError(e).message };
  }
}

/** Hoàn tác lượt hỏi thăm: chỉ người ghi / admin (RLS delete) — xoá lượt rồi gỡ ghi chú CSKH đi kèm. */
export async function undoCareCheckin(id: string): Promise<Result> {
  const t = await getTranslations("care");
  try {
    await requirePermission("care.edit");
    const checkinId = z.uuid().parse(id);
    const db = await createClient();
    const { data, error } = await db.from("care_checkins").delete().eq("id", checkinId).select("customer_id,note_id");
    if (error) throw error;
    const row = data?.[0];
    if (!row) return { error: t("error.undoDenied") }; // không phải người ghi / đã hoàn tác
    if (row.note_id) await removeNote(db, CUSTOMER_NOTES, row.customer_id as string, row.note_id as string);
    revalidateCare();
    return {};
  } catch (e) {
    return { error: normalizeError(e).message };
  }
}

/**
 * Thông báo sáng CSKH — 1 / người / ngày, tạo lần đầu mở app trong ngày (chuông gọi, localStorage chặn gọi lại).
 * Đếm bằng careDigestCounts (khớp lọc "Cần làm" của trang); RPC chỉ ghi cho chính người gọi + unique index chặn trùng.
 */
export async function ensureCareDigest() {
  try {
    const profile = await getCurrentProfile();
    if (profile?.status !== "active" || !profile.permissions.includes("care.view")) return;
    const db = await createClient();
    const today = todayUtc7();
    const { data: sent } = await db.from("notifications").select("id")
      .eq("kind", "journey_digest").eq("ref", today).limit(1);
    if (sent?.length) return;
    const { data, error } = await db.rpc("journey_due_source", { p_since: `${today}T00:00:00+07:00` });
    if (error || !data) return;
    const counts = careDigestCounts(data as CareSource, profile.id, today);
    if (counts.today + counts.overdue + counts.care === 0) return;
    await db.rpc("notify_journey_digest", { p_date: today, p_today: counts.today, p_overdue: counts.overdue, p_care: counts.care });
  } catch {
    // Thông báo phụ — lỗi không được làm hỏng app.
  }
}
