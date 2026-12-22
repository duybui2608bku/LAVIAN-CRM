"use server";

import { requireAdmin, requirePermission } from "@/lib/auth";
import { normalizeError } from "@/lib/errors";
import { regionNames } from "@/lib/id-regions";
import {
  fbTokenDaysLeft,
  fetchFbAdCampaigns,
  fetchFbAdCampaignsByIds,
  fetchFbAds,
  fetchFbCampaigns,
  setFbCampaignStatus,
  type FbCampaign,
} from "@/lib/marketing";
import type { MetaEventName } from "@/lib/meta-capi";
import { sendMetaEvent } from "@/lib/meta-customer";
import { fetchWaAdIds, PANCAKE_PAGES } from "@/lib/pancake";
import { rangeError } from "@/lib/reports";
import {
  countPotential,
  inboxDateRange,
  unmatchedIgAdIds,
  untilToday,
  waLeadPhones,
  type PotentialCounts,
} from "@/lib/smax-inbox";
import { te } from "@/lib/errors/translate";
import { fetchIgByPhone, fetchInboxThreads } from "@/lib/smax-threads";
import { createClient } from "@/lib/supabase/server";
import { jwtDaysLeft, TOKEN_WARN_DAYS } from "@/lib/token-expiry";

const MAX_DAYS = 92;
const META_KEEP_DAYS = 60; // Meta chỉ nhận sự kiện offline trong 62 ngày → cũ hơn thì gửi lại cũng bị từ chối

export interface AdsStats {
  /** Currency tài khoản ads (vd. "IDR", "VND"); null khi FB lỗi. */
  currency: string | null;
  spend: number | null;
  messages: number | null;
  campaigns: FbCampaign[] | null;
  /** Phễu SMAX: KH tiềm năng (khách mới có tag Phone/WA, Booking, Deposit) + Đặt lịch / Đến cơ sở (gắn tag trong kỳ):
   *  tổng + theo chiến dịch IG / số WA; null khi lỗi. */
  potential: PotentialCounts | null;
  /** "WA-xxxx" đã nối Pancake (tra được ad_id) — số khác hiện "—" ở dòng Biết nguồn QC. */
  pancakeWa: string[];
  errors: { fb?: string; campaigns?: string; db?: string; potential?: string; pancake?: string };
  error?: string;
}

const PANCAKE_WA = Object.keys(PANCAKE_PAGES).map((n) => `WA-${n.slice(-4)}`);

/**
 * Phễu theo chiến dịch (SMAX + ad_id → chiến dịch FB); khách IG chuyển sang WA tính 1 lần, về IG.
 * Khách WA: ad_id tra qua Pancake (chỉ KH tiềm năng, có cache). Pancake / Facebook lỗi vẫn ra phễu tổng (chỉ thiếu
 * phần theo chiến dịch), lỗi trả kèm để hiện trên trang.
 */
async function fetchPotential(from: string, to: string): Promise<{ counts: PotentialCounts; pancakeError?: string; fbError?: string }> {
  // Theo tin nhắn từ `from` tới hôm nay: đủ khách mới của kỳ + khách được gắn booking/purchase trong kỳ (như Báo cáo SMAX).
  const threadsP = fetchInboxThreads(from, untilToday(to));
  let fbError: string | undefined;
  const [threads, ads, igByPhone] = await Promise.all([
    threadsP,
    fetchFbAdCampaigns(from, to).catch((err: unknown) => {
      fbError = normalizeError(err).message;
      return new Map<string, string>();
    }),
    fetchIgByPhone(from, [threadsP]),
  ]);
  const range = { from, to, igByPhone };
  let pancakeError: string | undefined;
  const since = Date.parse(inboxDateRange(from, to)[0]);
  const waAdIds = await fetchWaAdIds(waLeadPhones(threads, range), since).catch((err: unknown) => {
    pancakeError = `Pancake: ${normalizeError(err).message}`;
    return new Map<string, string>();
  });
  // Khách bấm QC cũ (không chạy trong kỳ) → ad_id không có trong insights kỳ này; tra thẳng để không rơi khỏi chiến dịch.
  const unmatched = [...unmatchedIgAdIds(threads, ads, igByPhone), ...[...waAdIds.values()].filter((id) => !ads.has(id))];
  if (!fbError) for (const [ad, campaign] of await fetchFbAdCampaignsByIds(unmatched)) ads.set(ad, campaign);
  return { counts: countPotential(threads, ads, { ...range, waAdIds }), pancakeError, fbError };
}

/** Số liệu trang Marketing theo khoảng ngày Việt Nam `YYYY-MM-DD` (tối đa 92 ngày). */
export async function getAdsStats(from: string, to: string): Promise<AdsStats> {
  await requirePermission("marketing.view");

  const stats: AdsStats = {
    currency: null,
    spend: null,
    messages: null,
    campaigns: null,
    potential: null,
    pancakeWa: PANCAKE_WA,
    errors: {},
  };
  const badRange = rangeError(from, to, MAX_DAYS);
  const error = badRange ? await te(...badRange) : null;
  if (error) return { ...stats, error };

  const [fb, campaigns, potential] = await Promise.allSettled([
    fetchFbAds(from, to),
    fetchFbCampaigns(from, to),
    fetchPotential(from, to),
  ]);

  if (potential.status === "fulfilled") {
    stats.potential = potential.value.counts;
    stats.errors.pancake = potential.value.pancakeError;
  } else stats.errors.potential = normalizeError(potential.reason).message;

  if (fb.status === "fulfilled") {
    stats.currency = fb.value.currency;
    stats.spend = fb.value.spend;
    stats.messages = fb.value.messages;
  } else stats.errors.fb = normalizeError(fb.reason).message;
  if (potential.status === "fulfilled") stats.errors.fb ??= potential.value.fbError;

  if (campaigns.status === "fulfilled") stats.campaigns = campaigns.value;
  else stats.errors.campaigns = normalizeError(campaigns.reason).message;

  return stats;
}

/** Bật (ACTIVE) / tạm dừng (PAUSED) một chiến dịch FB. */
export async function updateCampaignStatus(
  id: string,
  status: "ACTIVE" | "PAUSED",
): Promise<{ error?: string }> {
  await requirePermission("marketing.edit");
  if (!/^\d+$/.test(id) || (status !== "ACTIVE" && status !== "PAUSED"))
    return { error: await te("badParams") };
  try {
    await setFbCampaignStatus(id, status);
    return {};
  } catch (err) {
    return { error: normalizeError(err).message };
  }
}

export interface AdsHealth {
  /** Token còn ≤ 5 ngày hoặc đã hết hạn (âm). Chỉ số ngày — không bao giờ trả token. */
  tokens: { name: string; env: string; days: number }[];
  /** Sự kiện Meta chưa gửi được trong 60 ngày + lý do gần nhất. */
  unsent: number;
  lastError: string | null;
  error?: string;
}

const unsentEvents = (db: Awaited<ReturnType<typeof createClient>>, limit: number) =>
  db.from("meta_events").select("event_id, event, customer_id, value, error, customer:customers(phone, full_name, region_code)", { count: "exact" }).neq("status", "sent")
    .gte("event_time", new Date(Date.now() - META_KEEP_DAYS * 86_400_000).toISOString())
    .order("updated_at", { ascending: false }).limit(limit);

/** Quản trị viên: token sắp hết hạn + sự kiện Meta lỗi. */
export async function getAdsHealth(): Promise<AdsHealth> {
  try {
    await requireAdmin();
    const [fb, events] = await Promise.all([fbTokenDaysLeft(), unsentEvents(await createClient(), 1)]);
    const tokens = [
      { name: "SMAX", env: "SMAX_TOKEN", days: jwtDaysLeft(process.env.SMAX_TOKEN) },
      { name: "Pancake", env: "PANCAKE_JWT", days: jwtDaysLeft(process.env.PANCAKE_JWT) },
      { name: "Facebook", env: "FB_TOKEN", days: fb },
    ].flatMap((k) => (k.days != null && k.days <= TOKEN_WARN_DAYS ? [{ ...k, days: k.days }] : []));
    return {
      tokens,
      unsent: events.count ?? 0,
      lastError: events.data?.[0]?.error ?? null,
      ...(events.error ? { error: normalizeError(events.error).message } : {}),
    };
  } catch (err) {
    return { tokens: [], unsent: 0, lastError: null, error: normalizeError(err).message };
  }
}

/** Gửi lại các sự kiện Meta chưa gửi được (tối đa 100 / lần bấm); đọc lại thông tin khách từ DB. */
export async function resendMetaEvents(): Promise<{ sent?: number; left?: number; error?: string }> {
  try {
    await requireAdmin();
    const db = await createClient();
    const { data, count, error } = await unsentEvents(db, 100);
    if (error) throw error;
    let sent = 0;
    for (let i = 0; i < data.length; i += 5) {
      const results = await Promise.all(data.slice(i, i + 5).map((e) => {
        const c = e.customer as unknown as { phone: string; full_name: string; region_code: string | null } | null;
        return c && sendMetaEvent(e.event as MetaEventName, e.event_id.slice(e.event.length + 1),
          { id: e.customer_id, phone: c.phone, full_name: c.full_name, ...regionNames(c.region_code) }, e.value ?? undefined);
      }));
      sent += results.filter((r) => r === "sent").length;
    }
    return { sent, left: (count ?? data.length) - sent };
  } catch (err) {
    return { error: normalizeError(err).message };
  }
}
