"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";

import { getCurrentProfile } from "@/lib/auth";
import { canReviewLeave } from "@/lib/leave";
import { normalizeError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { LEAVE_KINDS, LEAVE_PERIODS, type LeaveInput } from "@/types/leave";

type Result = { error?: string };

// Lỗi theo ngôn ngữ người dùng: `leave.err_<key>` trong messages/{vi,en,id}.json.
const err = async (key: string): Promise<Result> => ({ error: (await getTranslations("leave"))(`err_${key}`) });

// Lỗi do trigger DB raise (migration 20261208100000) → câu dễ hiểu.
const DB_ERRORS = ["leave_overlap", "leave_bad_transition"];

const fail = async (e: unknown): Promise<Result> => {
  const message = normalizeError(e).message;
  if (message === UNAUTHENTICATED) return err("login");
  const known = DB_ERRORS.find((k) => message.includes(k));
  return known ? err(known.replace("leave_", "")) : { error: message };
};

const isYmd = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

const UNAUTHENTICATED = "leave:unauthenticated";

async function requireActive() {
  const profile = await getCurrentProfile();
  if (profile?.status !== "active") throw new Error(UNAUTHENTICATED);
  return profile;
}

const refresh = () => revalidatePath("/leave", "layout");

/** Tạo đơn nghỉ. Người xin + trạng thái Chờ duyệt do trigger DB điền; DB chặn trùng ngày. */
export async function createLeave(input: LeaveInput): Promise<Result> {
  try {
    await requireActive();
    const reason = input.reason?.trim() ?? "";
    if (!LEAVE_KINDS.includes(input.kind)) return err("kind");
    if (!LEAVE_PERIODS.includes(input.period)) return err("period");
    if (!isYmd(input.start_date) || !isYmd(input.end_date) || input.end_date < input.start_date) {
      return err("range");
    }
    if (input.period !== "full" && input.start_date !== input.end_date) {
      return err("halfDay");
    }
    if (!reason || reason.length > 1000) return err("reason");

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
    if (!data?.length) return err("cancelPending");
    refresh();
    return {};
  } catch (e) {
    return fail(e);
  }
}

/** Admin / Leader Telesales: duyệt / từ chối đơn chờ, hoặc huỷ đơn đã duyệt — kèm ghi chú tuỳ chọn. */
export async function reviewLeave(
  id: string,
  status: "approved" | "rejected" | "cancelled",
  note?: string,
): Promise<Result> {
  try {
    const profile = await requireActive();
    if (!canReviewLeave(profile)) return err("adminOnly");
    if (!["approved", "rejected", "cancelled"].includes(status)) return err("status");
    const reviewNote = note?.trim() || null;
    if (reviewNote && reviewNote.length > 1000) return err("note");

    const db = await createClient();
    const { data, error } = await db.from("leave_requests")
      .update({ status, review_note: reviewNote }).eq("id", id).select("id");
    if (error) throw error;
    if (!data?.length) return err("notFound");
    refresh();
    return {};
  } catch (e) {
    return fail(e);
  }
}
