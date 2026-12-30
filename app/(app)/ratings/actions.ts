"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAdmin } from "@/lib/auth";
import { normalizeError } from "@/lib/errors";
import { importedReviewSchema, mergeReviews, type ExternalReview, type ImportedReview } from "@/lib/external-reviews";
import { translatePending } from "@/lib/external-reviews-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";

const importSchema = z.object({ source: z.string().min(1), rows: z.array(importedReviewSchema).min(1).max(2000) });

/** Ghi đánh giá đọc từ file Excel. Trả số bài mới hoặc có thay đổi. */
export async function importReviews(source: string, rows: ImportedReview[]): Promise<{ changed: number; error?: undefined } | { error: string }> {
  try {
    await requireAdmin();
    const input = importSchema.parse({ source, rows });
    const db = createAdminClient();
    const existing = await fetchAll<ExternalReview>((from, to) => db.from("external_reviews")
      .select("id,author,author_no,author_info,stars,reviewed_on,content,details,reply,translations")
      .eq("source", input.source).order("id").range(from, to));
    const changed = mergeReviews(existing, input.rows);
    if (changed.length) {
      const updated_at = new Date().toISOString();
      const { error } = await db.from("external_reviews")
        .upsert(changed.map((r) => ({ ...r, source: input.source, updated_at })), { onConflict: "source,author,author_no" });
      if (error) throw error;
      revalidatePath("/ratings");
    }
    return { changed: changed.length };
  } catch (e) {
    return { error: normalizeError(e).message };
  }
}

/** Dịch 1 lượt; màn hình gọi lại tới khi `left` = 0. */
export async function translateReviews(source: string): Promise<{ done: number; left: number; error?: undefined } | { error: string }> {
  try {
    await requireAdmin();
    const res = await translatePending(z.string().min(1).parse(source));
    if (res.done) revalidatePath("/ratings");
    return res;
  } catch (e) {
    return { error: normalizeError(e).message };
  }
}
