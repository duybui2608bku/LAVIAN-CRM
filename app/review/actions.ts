"use server";

import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { userAgentFromString } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";

import { normalizeError } from "@/lib/errors";
import { ratingSchema, type RatingInput } from "@/lib/ratings";
import { getRatingStaff, getReviewVisit } from "@/lib/ratings-server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Khách ở cơ sở dùng chung Wi-Fi (chung IP) → không đặt thấp hơn. */
const MAX_PER_HOUR = 20;

/** CÔNG KHAI, không đăng nhập: mọi thứ gửi lên đều phải kiểm lại ở đây. */
export async function submitRating(input: RatingInput, visitId?: string): Promise<{ error?: string }> {
  const t = await getTranslations("review");
  try {
    const parsed = ratingSchema.safeParse(input);
    if (!parsed.success) return { error: t("error") };
    const [staff, visit] = await Promise.all([getRatingStaff(), getReviewVisit(visitId)]);
    if (visit?.rated) return {};
    // Link riêng: người của lịch thắng, không nhận id trình duyệt gửi lên. Còn lại phải là người đang hoạt động.
    const sales = visit?.sales ?? staff.sales.find((s) => s.id === parsed.data.sales_id);
    const master = visit?.master ?? staff.master.find((s) => s.id === parsed.data.master_id);
    if (!sales || !master) return { error: t("error") };

    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
    const ip_hash = createHmac("sha256", process.env.SUPABASE_SECRET_KEY!).update(ip).digest("hex");
    const db = createAdminClient();
    const recent = await db.from("ratings").select("id", { count: "exact", head: true })
      .eq("ip_hash", ip_hash).gte("created_at", new Date(Date.now() - 3_600_000).toISOString());
    if (recent.error) throw recent.error;
    if ((recent.count ?? 0) >= MAX_PER_HOUR) return { error: t("tooMany") };

    const { device, os, browser } = userAgentFromString(h.get("user-agent") ?? undefined);
    const { error } = await db.from("ratings").insert({
      ...parsed.data,
      sales_id: sales.id,
      master_id: master.id,
      ...(visit && { appointment_id: visit.id }),
      locale: await getLocale(),
      device: [device.model, os.name, browser.name].filter(Boolean).join(" · ").slice(0, 120),
      ip_hash,
    });
    // 23505 = lịch này vừa được đánh giá (gửi 2 lần cùng lúc) → coi như xong.
    if (error && !(visit && error.code === "23505")) throw error;
    return {};
  } catch (e) {
    normalizeError(e); // ghi log máy chủ; khách chỉ thấy câu chung
    return { error: t("error") };
  }
}
