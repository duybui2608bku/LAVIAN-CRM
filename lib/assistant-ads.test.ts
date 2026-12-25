import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { createTranslator } from "next-intl";

import { adsReply, buildAdsCard, dailyRange, verdictOf } from "./assistant-ads.ts";
import type { FbCampaign } from "./marketing.ts";

const camp = (name: string, spend: number, messages: number, o: Partial<FbCampaign> = {}): FbCampaign =>
  ({ id: name, name, accountId: "1", accountName: "A", status: "ACTIVE", platforms: ["wa"], thumbnail: null, spend, messages, impressions: 1, reach: 1, ...o });
const funnel = (potential: number, booking: number) => ({ potential, booking, showUp: 0 });
const campaigns = [camp("WA3455 - Rẻ", 200, 10), camp("Đắt", 400, 5), camp("Mới", 20, 0), camp("Xem video", 380, 0, { platforms: [] })];
const src = { currency: "VND", spend: 1000, messages: 15, campaigns, potential: null, days: new Map([["2026-12-25", { spend: 1000, messages: 15 }], ["2026-12-24", { spend: 2000, messages: 20 }]]) };
const q = (from: string, to = from, campaign = "") => ({ from, to, campaign });
const TODAY = "2026-12-25";
const t = (l: string) => createTranslator({ locale: l, messages: JSON.parse(readFileSync(join(import.meta.dirname, "..", "messages", `${l}.json`), "utf8")), namespace: "assistant.ads" }) as unknown as Parameters<typeof adsReply>[2];

test("quảng cáo: xếp nhóm so với chi tiêu / tin nhắn trung bình", () => {
  const v = (spend: number, messages: number, bookings = 0) => verdictOf({ spend, messages, bookings }, 40, 500);
  assert.equal(v(340, 10), "good"); // rẻ hơn đúng 15%
  assert.equal(v(400, 10), "normal");
  assert.equal(v(520, 10), "weak"); // đắt hơn đúng 30%
  assert.equal(v(120, 0), "weak"); // chi 3 lần trung bình mà không có tin
  assert.equal(v(119, 1), "few");
  assert.equal(v(520, 10, 2), "good"); // đắt / tin nhưng đặt lịch rẻ
  assert.equal(verdictOf({ spend: 100, messages: 0, bookings: 0 }, null, null), "few");
});

test("quảng cáo: chiến dịch không nhắm tin nhắn không vào trung bình và không bị chê", () => {
  const card = buildAdsCard(q(TODAY), TODAY, src);
  assert.deepEqual(card.groups.map((g) => [g.verdict, g.rows.map((r) => r.name)]), [["good", ["WA3455 - Rẻ"]], ["weak", ["Đắt"]], ["few", ["Mới"]], ["other", ["Xem video"]]]);
  assert.deepEqual([card.spend, card.messages, card.leads], [1000, 15, null]);
});

test("quảng cáo: ngày chưa hết thì không so chi tiêu, tin nhắn với kỳ trước", () => {
  assert.deepEqual(buildAdsCard(q(TODAY), TODAY, src).prev, { spend: null, messages: null, cost: 100 });
  assert.deepEqual(buildAdsCard(q(TODAY), "2026-12-26", src).prev, { spend: 2000, messages: 20, cost: 100 });
});

test("quảng cáo: biểu đồ từ 7 tới 31 ngày, lấy đủ kỳ trước", () => {
  assert.deepEqual(dailyRange(q(TODAY)), { chart: "2026-12-19", start: "2026-12-19" });
  assert.deepEqual(dailyRange(q("2026-12-01", TODAY)), { chart: "2026-12-01", start: "2026-11-06" });
  assert.deepEqual(dailyRange(q("2026-10-01", TODAY)).chart, "2026-11-25");
  assert.equal(buildAdsCard(q(TODAY), TODAY, src).days.length, 7);
});

test("quảng cáo: hỏi riêng một chiến dịch, bỏ qua dấu và khoảng cách", () => {
  const potential = { byCampaign: { "WA3455 - Rẻ": funnel(3, 1) }, byWa: {}, total: funnel(9, 4), waAdKnown: {} };
  const card = buildAdsCard(q(TODAY, TODAY, "wa 3455"), TODAY, { ...src, potential });
  assert.deepEqual([card.spend, card.messages, card.leads, card.bookings, card.days.length, card.prev], [200, 10, 3, 1, 0, null]);
});

test("quảng cáo: câu tóm tắt đủ số ở cả 3 ngôn ngữ, không có dữ liệu thì nói rõ", () => {
  const card = buildAdsCard(q(TODAY), TODAY, src);
  const text = (l: string, c = card) => adsReply(c, "campaigns", t(l), l).answer.replace(/\u00a0/g, " ");
  assert.equal(text("vi"), "Dạ, hôm nay quảng cáo chi **1.000 ₫**, được **15** tin nhắn (67 ₫ / tin).\n\nĐang tốt: **WA3455 - Rẻ**\n\nNên xem lại: **Đắt**");
  assert.match(text("vi", buildAdsCard(q("2026-12-01", TODAY), TODAY, src)), /^Dạ, từ 01\/12 tới 25\/12 quảng cáo chi/);
  assert.match(text("vi", buildAdsCard(q(TODAY), TODAY, { ...src, campaigns: [...campaigns, camp("Rẻ 2", 250, 10)] })), /Đang tốt: \*\*WA3455 - Rẻ\*\* và 1 chiến dịch khác/);
  for (const l of ["en", "id"]) assert.match(text(l), /WA3455 - Rẻ/);
  assert.match(text("vi", buildAdsCard(q(TODAY, TODAY, "abc"), TODAY, src)), /không thấy chiến dịch nào có tên “abc”/);
  assert.match(text("vi", buildAdsCard(q(TODAY), TODAY, { ...src, campaigns: [] })), /không có chiến dịch nào chạy/);
});

test("quảng cáo: hỏi chi tiêu thì chỉ một câu, hỏi chiến dịch mới nêu tốt / nên xem lại", () => {
  const card = buildAdsCard(q(TODAY), TODAY, src);
  const ask = (show: Parameters<typeof adsReply>[1], c = card) => adsReply(c, show, t("vi"), "vi");
  assert.equal(ask("spend").card, undefined);
  assert.doesNotMatch(ask("spend").answer, /Đang tốt|Nên xem lại|\n/);
  assert.equal(ask("numbers").answer, ask("spend").answer);
  assert.deepEqual(ask("numbers").card, { ...card, groups: [] });
  assert.equal(ask("campaigns").card, card);
  assert.equal(ask("campaigns", buildAdsCard(q(TODAY), TODAY, { ...src, campaigns: [] })).card, undefined);
});
