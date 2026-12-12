"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";

import { requireAdmin, requireAnyPermission, requirePermission } from "@/lib/auth";
import { normalizeError } from "@/lib/errors";
import { formatPhone, isValidPhone } from "@/lib/phone";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { REFERRER_FIELDS, type Referrer } from "@/types/referral";

type Result = { error?: string };
type ReferrerInput = { full_name: string; phone: string; note?: string };

const code = (e: unknown) => (e && typeof e === "object" && "code" in e ? e.code : null);

/** Tên 1–200 ký tự + SĐT hợp lệ (lưu đã formatPhone như customers.phone). */
async function clean(input: ReferrerInput) {
  const t = await getTranslations("referrals");
  const full_name = input.full_name.trim().slice(0, 200);
  if (!full_name) throw new Error(t("nameRequired"));
  if (!isValidPhone(input.phone)) throw new Error(t("phoneInvalid"));
  return { full_name, phone: formatPhone(input.phone), ...(input.note !== undefined ? { note: input.note.trim().slice(0, 1000) } : {}) };
}

/** Ô chọn người giới thiệu ở drawer khách (React Query key ["referrers"]). */
export async function listReferrers(): Promise<Referrer[]> {
  await requireAnyPermission("customers.view", "customers.edit", "appointments.edit", "referrals.view");
  const db = await createClient();
  return fetchAll<Referrer>((a, b) => db.from("referrers").select(REFERRER_FIELDS).order("full_name").order("id").range(a, b));
}

/** Thêm người giới thiệu (drawer khách hoặc trang /referrals). SĐT đã có → trả người cũ, không ghi đè tên. */
export async function createReferrer(input: ReferrerInput): Promise<{ referrer?: Referrer; error?: string }> {
  try {
    await requireAnyPermission("customers.edit", "appointments.edit", "referrals.edit");
    const row = await clean(input);
    const db = await createClient();
    const { data, error } = await db.from("referrers").insert(row).select(REFERRER_FIELDS).single();
    if (code(error) === "23505") {
      const old = await db.from("referrers").select(REFERRER_FIELDS).eq("phone", row.phone).single();
      if (old.error) throw old.error;
      return { referrer: old.data };
    }
    if (error) throw error;
    revalidatePath("/referrals");
    return { referrer: data };
  } catch (e) {
    return { error: normalizeError(e).message };
  }
}

export async function updateReferrer(id: string, input: ReferrerInput): Promise<Result> {
  try {
    await requirePermission("referrals.edit");
    const db = await createClient();
    const { error } = await db.from("referrers").update(await clean(input)).eq("id", id);
    if (code(error) === "23505") return { error: (await getTranslations("referrals"))("phoneTaken") };
    if (error) throw error;
    revalidatePath("/referrals");
    return {};
  } catch (e) {
    return { error: normalizeError(e).message };
  }
}

/** FK restrict (23503): còn khách / lần chi gắn vào → không xoá được. */
export async function deleteReferrer(id: string): Promise<Result> {
  try {
    await requirePermission("referrals.edit");
    const db = await createClient();
    const { error } = await db.from("referrers").delete().eq("id", id);
    if (code(error) === "23503") return { error: (await getTranslations("referrals"))("inUse") };
    if (error) throw error;
    revalidatePath("/referrals");
    return {};
  } catch (e) {
    return { error: normalizeError(e).message };
  }
}

/** Ghi 1 lần chi hoa hồng (IDR > 0). Người ghi + thời điểm do DB đặt. */
export async function addReferralPayout(referrerId: string, input: { amount: number; note?: string }): Promise<Result> {
  try {
    await requirePermission("referrals.edit");
    if (!Number.isInteger(input.amount) || input.amount <= 0) throw new Error((await getTranslations("referrals"))("amountInvalid"));
    const db = await createClient();
    const { error } = await db.from("referral_payouts")
      .insert({ referrer_id: referrerId, amount: input.amount, note: (input.note ?? "").trim().slice(0, 1000) });
    if (error) throw error;
    revalidatePath("/referrals");
    return {};
  } catch (e) {
    return { error: normalizeError(e).message };
  }
}

/** Ghi sai → admin xoá rồi ghi lại (không sửa). */
export async function deleteReferralPayout(id: string): Promise<Result> {
  try {
    await requireAdmin();
    const db = await createClient();
    const { error } = await db.from("referral_payouts").delete().eq("id", id);
    if (error) throw error;
    revalidatePath("/referrals");
    return {};
  } catch (e) {
    return { error: normalizeError(e).message };
  }
}
