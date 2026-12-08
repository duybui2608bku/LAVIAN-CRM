"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/auth";
import { normalizeError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { LEAVE_KINDS, LEAVE_PERIODS, type LeaveInput } from "@/types/leave";

type Result = { error?: string };

// Lỗi do trigger DB raise (migration 20261208100000) → câu dễ hiểu.
const DB_ERRORS: Record<string, string> = {
  leave_overlap: "Bạn đã có đơn nghỉ trùng ngày này (đang chờ hoặc đã duyệt).",
  leave_bad_transition: "Đơn đã được xử lý, không đổi được trạng thái này.",
};

const fail = (e: unknown): Result => {
  const message = normalizeError(e).message;
  const known = Object.keys(DB_ERRORS).find((k) => message.includes(k));
  return { error: known ? DB_ERRORS[known] : message };
};

const isYmd = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

async function requireActive() {
  const profile = await getCurrentProfile();
  if (profile?.status !== "active") throw new Error("Bạn cần đăng nhập.");
  return profile;
}

const refresh = () => revalidatePath("/leave", "layout");

/** Tạo đơn nghỉ. Người xin + trạng thái Chờ duyệt do trigger DB điền; DB chặn trùng ngày. */
export async function createLeave(input: LeaveInput): Promise<Result> {
  try {
    await requireActive();
    const reason = input.reason?.trim() ?? "";
    if (!LEAVE_KINDS.includes(input.kind)) return { error: "Vui lòng chọn loại nghỉ." };
    if (!LEAVE_PERIODS.includes(input.period)) return { error: "Vui lòng chọn buổi nghỉ." };
    if (!isYmd(input.start_date) || !isYmd(input.end_date) || input.end_date < input.start_date) {
      return { error: "Khoảng ngày nghỉ không hợp lệ." };
    }
    if (input.period !== "full" && input.start_date !== input.end_date) {
      return { error: "Nghỉ nửa ngày chỉ áp dụng cho 1 ngày." };
    }
    if (!reason || reason.length > 1000) return { error: "Lý do 1–1000 ký tự." };

    const db = await createClient();
    const { error } = await db.from("leave_requests").insert({
      kind: input.kind, start_date: input.start_date, end_date: input.end_date, period: input.period, reason,
    });
    if (error) throw error;
    refresh();
    return {};
  } catch (e) {
    return fail(e);
  }
}

/** Chủ đơn huỷ đơn còn Chờ duyệt (RLS + trigger chặn trường hợp khác). */
export async function cancelLeave(id: string): Promise<Result> {
  try {
    await requireActive();
    const db = await createClient();
    const { data, error } = await db.from("leave_requests").update({ status: "cancelled" }).eq("id", id).select("id");
    if (error) throw error;
    if (!data?.length) return { error: "Chỉ huỷ được đơn còn chờ duyệt." };
    refresh();
    return {};
  } catch (e) {
    return fail(e);
  }
}

/** Admin: duyệt / từ chối đơn chờ, hoặc huỷ đơn đã duyệt — kèm ghi chú tuỳ chọn. */
export async function reviewLeave(
  id: string,
  status: "approved" | "rejected" | "cancelled",
  note?: string,
): Promise<Result> {
  try {
    const profile = await requireActive();
    if (profile.role !== "admin") return { error: "Chỉ admin được duyệt đơn nghỉ." };
    if (!["approved", "rejected", "cancelled"].includes(status)) return { error: "Trạng thái không hợp lệ." };
    const reviewNote = note?.trim() || null;
    if (reviewNote && reviewNote.length > 1000) return { error: "Ghi chú tối đa 1000 ký tự." };

    const db = await createClient();
    const { data, error } = await db.from("leave_requests")
      .update({ status, review_note: reviewNote }).eq("id", id).select("id");
    if (error) throw error;
    if (!data?.length) return { error: "Không tìm thấy đơn." };
    refresh();
    return {};
  } catch (e) {
    return fail(e);
  }
}
