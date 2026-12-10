"use server";

import { requirePermission } from "@/lib/auth";
import { normalizeError } from "@/lib/errors";
import {
  fetchFbAdCampaigns,
  fetchFbAdCampaignsByIds,
  fetchFbAds,
  fetchFbCampaigns,
  setFbCampaignStatus,
  type FbCampaign,
} from "@/lib/marketing";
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
 * Khách WA: ad_id tra qua Pancake (chỉ KH tiềm năng, có cache); Pancake lỗi vẫn ra phễu, `pancakeError` báo lỗi.
 */
async function fetchPotential(from: string, to: string): Promise<{ counts: PotentialCounts; pancakeError?: string }> {
  // Theo tin nhắn từ `from` tới hôm nay: đủ khách mới của kỳ + khách được gắn booking/purchase trong kỳ (như Báo cáo SMAX).
  const threadsP = fetchInboxThreads(from, untilToday(to));
  const [threads, ads, igByPhone] = await Promise.all([threadsP, fetchFbAdCampaigns(from, to), fetchIgByPhone(from, [threadsP])]);
  const range = { from, to, igByPhone };
  let pancakeError: string | undefined;
  const since = Date.parse(inboxDateRange(from, to)[0]);
  const waAdIds = await fetchWaAdIds(waLeadPhones(threads, range), since).catch((err: unknown) => {
    pancakeError = `Pancake: ${normalizeError(err).message}`;
    return new Map<string, string>();
  });
  // Khách bấm QC cũ (không chạy trong kỳ) → ad_id không có trong insights kỳ này; tra thẳng để không rơi khỏi chiến dịch.
  const unmatched = [...unmatchedIgAdIds(threads, ads, igByPhone), ...[...waAdIds.values()].filter((id) => !ads.has(id))];
  for (const [ad, campaign] of await fetchFbAdCampaignsByIds(unmatched)) ads.set(ad, campaign);
  return { counts: countPotential(threads, ads, { ...range, waAdIds }), pancakeError };
}

/** Số liệu trang Marketing theo khoảng ngày Việt Nam `YYYY-MM-DD`. */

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
  const badRange = rangeError(from, to);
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
