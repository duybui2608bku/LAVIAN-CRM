"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/auth";
import { normalizeError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import {
  FEEDBACK_KINDS, FEEDBACK_MAX_IMAGES, FEEDBACK_STATUSES,
  type FeedbackInput, type FeedbackStatus,
} from "@/types/feedback";

type Result = { error?: string };

const fail = (e: unknown) => ({ error: normalizeError(e).message });

async function requireActive() {
  const profile = await getCurrentProfile();
  if (profile?.status !== "active") throw new Error("Bạn cần đăng nhập.");
  return profile;
}

/** Ảnh: URL https từ /api/upload (CDN). */
const isImageUrl = (u: unknown): u is string => typeof u === "string" && u.length <= 1000 && /^https:\/\/\S+$/.test(u);

/** Gửi góp ý / đề xuất. Người gửi, bộ phận, trạng thái do trigger DB điền. */
export async function createFeedback(input: FeedbackInput): Promise<Result> {
  try {
    await requireActive();
    const title = input.title?.trim() ?? "";
    const body = input.body?.trim() ?? "";
    if (!FEEDBACK_KINDS.includes(input.kind)) return { error: "Vui lòng chọn loại." };
    if (!title || title.length > 200) return { error: "Tiêu đề 1–200 ký tự." };
    if (!body || body.length > 5000) return { error: "Nội dung 1–5000 ký tự." };
    const images = (input.images ?? []).filter(isImageUrl);
    if (images.length > FEEDBACK_MAX_IMAGES) return { error: `Tối đa ${FEEDBACK_MAX_IMAGES} ảnh.` };

    const db = await createClient();
    const { error } = await db.from("feedbacks").insert({ kind: input.kind, title, body, images });
    if (error) throw error;
    revalidatePath("/feedback");
    return {};
  } catch (e) {
    return fail(e);
  }
}

/** Trả lời góp ý: bình luận và/hoặc (admin) đổi trạng thái. RLS chặn người không phải admin đổi trạng thái. */
export async function replyFeedback(id: string, input: { body?: string; status?: FeedbackStatus | null }): Promise<Result> {
  try {
    const profile = await requireActive();
    const body = input.body?.trim() || null;
    const status = input.status ?? null;
    if (status && (profile.role !== "admin" || !FEEDBACK_STATUSES.includes(status))) {
      return { error: "Bạn không có quyền đổi trạng thái." };
    }
    if (!body && !status) return { error: "Vui lòng nhập nội dung." };
    if (body && body.length > 2000) return { error: "Bình luận tối đa 2000 ký tự." };

    const db = await createClient();
    const { error } = await db.from("feedback_comments").insert({ feedback_id: id, body, status });
    if (error) throw error;
    revalidatePath("/feedback");
    return {};
  } catch (e) {
    return fail(e);
  }
}

/** Xoá: admin, hoặc người gửi khi góp ý còn Mới (RLS). */
export async function deleteFeedback(id: string): Promise<Result> {
  try {
    await requireActive();
    const db = await createClient();
    const { data, error } = await db.from("feedbacks").delete().eq("id", id).select("id");
    if (error) throw error;
    if (!data?.length) return { error: "Chỉ xoá được góp ý còn trạng thái Mới." };
    revalidatePath("/feedback");
    return {};
  } catch (e) {
    return fail(e);
  }
}
