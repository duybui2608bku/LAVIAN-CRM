import "server-only";

import { askAi } from "@/lib/booking-check-server";
import { readTranslations, REVIEW_TEXTS, TRANSLATE_PROMPT, translationBatches, translationInput, type ExternalReview, type ReviewText } from "@/lib/external-reviews";
import { createAdminClient } from "@/lib/supabase/admin";
import { must } from "@/lib/supabase/fetch-all";

const PARALLEL = 4; // số lô hỏi AI cùng lúc
const TIMEOUT = 50_000; // dưới maxDuration 60 giây của trang /ratings

/** Dịch 1 lượt đánh giá đang chờ rồi lưu. `done` = số bài dịch xong, `left` = còn chờ. Cả lượt đều lỗi thì ném. */
export async function translatePending(source: string): Promise<{ done: number; left: number }> {
  const db = createAdminClient();
  const pending = must(await db.from("external_reviews").select(`id,${REVIEW_TEXTS.join(",")}`)
    .eq("source", source).is("translations", null).order("reviewed_on", { ascending: false }).order("id")
    .overrideTypes<Pick<ExternalReview, "id" | ReviewText>[], { merge: false }>());
  const results = await Promise.allSettled(translationBatches(pending).slice(0, PARALLEL).map(async (batch) => {
    // Chỉ chấm sao: không có gì để dịch, không tốn lượt AI.
    const empty = batch.every((r) => REVIEW_TEXTS.every((f) => !r[f]));
    const answer = empty ? "" : await askAi(TRANSLATE_PROMPT, JSON.stringify(translationInput(batch)), TIMEOUT, 12_000);
    const found = readTranslations(answer, batch);
    const saved = await Promise.all(batch.map(async (r, i) => {
      if (!found[i]) return 0;
      const { error } = await db.from("external_reviews").update({ translations: found[i] }).eq("id", r.id);
      if (error) throw error;
      return 1;
    }));
    return saved.filter(Boolean).length;
  }));
  const done = results.reduce((n, r) => n + (r.status === "fulfilled" ? r.value : 0), 0);
  const failed = results.find((r) => r.status === "rejected");
  if (!done && failed) throw failed.reason;
  return { done, left: pending.length - done };
}
