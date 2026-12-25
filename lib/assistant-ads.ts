/**
 * Trợ lý CRM trả lời về quảng cáo Facebook (openspec `assistant-ads-card`). File thuần, có test.
 * AI chỉ chọn kỳ và tên chiến dịch; câu tóm tắt và xếp nhóm do mã làm nên AI không bịa số được.
 */
import { addDays } from "./date-presets.ts";
import type { FbCampaign, FbDaily } from "./marketing.ts";
import { dayCount, previousRange, ratio } from "./reports.ts";
import type { PotentialCounts } from "./smax-inbox.ts";

/** `campaign`: chữ cần có trong tên chiến dịch, trống = tất cả. */
export type AdsQuery = { from: string; to: string; campaign: string };
/** Hỏi tới đâu trả lời tới đó. `spend`: chỉ một câu. `numbers`: thêm thẻ số liệu. `campaigns`: thêm chiến dịch tốt, nên xem lại. */
export const ADS_SHOWS = ["spend", "numbers", "campaigns"] as const;
export type AdsShow = (typeof ADS_SHOWS)[number];

export const VERDICTS = ["good", "weak", "normal", "few", "other"] as const;
/** `few`: chưa đủ dữ liệu. `other`: không nhắm tin nhắn nên không xếp hạng. */
export type Verdict = (typeof VERDICTS)[number];
/** `diff`: chi tiêu / tin nhắn lệch so với trung bình (-0.2 = rẻ hơn 20%); null = không có tin nhắn. */
export type AdsRow = { id: string; name: string; active: boolean; spend: number; messages: number; leads: number; bookings: number; diff: number | null };
export type AdsGroup = { verdict: Verdict; count: number; rows: AdsRow[] };

/** Thẻ kết quả, lưu ở `assistant_messages.card`. Thiếu nguồn SMAX thì `leads`, `bookings` null. */
export type AdsCard = AdsQuery & {
  /** Kỳ có hôm nay: số còn tăng tiếp. */
  live: boolean;
  currency: string | null;
  spend: number;
  messages: number;
  leads: number | null;
  bookings: number | null;
  /** Kỳ trước; `spend`, `messages` null khi kỳ này chưa hết nên không so được. */
  prev: { spend: number | null; messages: number | null; cost: number | null } | null;
  days: { day: string; spend: number; messages: number }[];
  groups: AdsGroup[];
};

const MAX_ROWS = 5; // mỗi nhóm
const MAX_BARS = 31;
const GOOD = -0.15;
const WEAK = 0.3;

/** Ngày cần hỏi Facebook: biểu đồ (ít nhất 7 ngày để có cái so) và kỳ trước. */
export function dailyRange({ from, to }: Pick<AdsQuery, "from" | "to">): { chart: string; start: string } {
  const n = Math.min(Math.max(dayCount(from, to), 7), MAX_BARS);
  const chart = addDays(to, 1 - n);
  const prev = previousRange(from, to).from;
  return { chart, start: prev < chart ? prev : chart };
}

type Judged = Pick<AdsRow, "spend" | "messages" | "bookings">;
/** `cost`: chi tiêu / tin nhắn trung bình; `perBooking`: chi tiêu / đặt lịch chung. */
export function verdictOf(c: Judged, cost: number | null, perBooking: number | null): Verdict {
  if (!cost) return "few";
  if (c.messages < 5 && c.spend < 3 * cost) return "few";
  if (c.bookings && perBooking && c.spend / c.bookings <= perBooking) return "good";
  if (!c.messages) return "weak";
  const diff = c.spend / c.messages / cost - 1;
  return diff <= GOOD ? "good" : diff >= WEAK ? "weak" : "normal";
}

const sum = <T>(list: readonly T[], of: (x: T) => number) => list.reduce((n, x) => n + of(x), 0);
const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "");

export function buildAdsCard(q: AdsQuery, today: string, src: {
  currency: string | null; spend: number | null; messages: number | null; campaigns: readonly FbCampaign[]; potential: PotentialCounts | null; days: ReadonlyMap<string, FbDaily>;
}): AdsCard {
  const { from, to, campaign } = q;
  // Chiến dịch không nhắm tin nhắn (tương tác, xem video) mà tính vào trung bình thì mọi chiến dịch khác đều thành "rẻ".
  const chat = (c: FbCampaign) => c.messages > 0 || c.platforms === null || c.platforms.length > 0;
  const judged = src.campaigns.filter(chat);
  const cost = ratio(sum(judged, (c) => c.spend), sum(judged, (c) => c.messages));
  const total = src.potential?.total;
  const perBooking = ratio(sum(judged, (c) => c.spend), total?.booking ?? null);
  const shown = src.campaigns.filter((c) => norm(c.name).includes(norm(campaign)));
  const rows = shown.map((c) => {
    const f = src.potential?.byCampaign[c.id];
    const row: AdsRow = {
      id: c.id, name: c.name, active: c.status === "ACTIVE", spend: c.spend, messages: c.messages, leads: f?.potential ?? 0, bookings: f?.booking ?? 0,
      diff: c.messages && cost ? c.spend / c.messages / cost - 1 : null,
    };
    return { row, verdict: chat(c) ? verdictOf(row, cost, perBooking) : ("other" as const) };
  });
  const groups = VERDICTS.flatMap((verdict): AdsGroup[] => {
    const list = rows.filter((r) => r.verdict === verdict).map((r) => r.row);
    // Tốt: rẻ nhất trước. Còn lại: tốn tiền nhất trước.
    list.sort((a, b) => (verdict === "good" ? (a.diff ?? 0) - (b.diff ?? 0) : b.spend - a.spend));
    return list.length ? [{ verdict, count: list.length, rows: list.slice(0, MAX_ROWS) }] : [];
  });
  const live = from <= today && to >= today;
  const base = { ...q, live, currency: src.currency, spend: sum(shown, (c) => c.spend), messages: sum(shown, (c) => c.messages), groups };
  // Lọc theo tên: Facebook chỉ trả số theo ngày của cả tài khoản nên không có biểu đồ, kỳ trước.
  if (campaign) return { ...base, leads: src.potential && sum(rows, (r) => r.row.leads), bookings: src.potential && sum(rows, (r) => r.row.bookings), prev: null, days: [] };

  const day = (d: string) => ({ day: d, spend: 0, messages: 0, ...src.days.get(d) });
  const span = (a: string, b: string) => Array.from({ length: dayCount(a, b) }, (_, i) => day(addDays(a, i)));
  const p = previousRange(from, to);
  const before = span(p.from, p.to);
  const spend = sum(before, (d) => d.spend), messages = sum(before, (d) => d.messages);
  const partial = live && dayCount(from, to) < 7;
  return {
    ...base, spend: src.spend ?? base.spend, messages: src.messages ?? base.messages, leads: total?.potential ?? null, bookings: total?.booking ?? null,
    prev: spend ? { spend: partial ? null : spend, messages: partial ? null : messages, cost: ratio(spend, messages) } : null,
    days: span(dailyRange(q).chart, to),
  };
}

const LOCALES: Record<string, string> = { vi: "vi-VN", en: "en-US", id: "id-ID" };
/** Tiền theo loại tiền của tài khoản quảng cáo, như trang Marketing. */
export const adsMoney = (value: number, currency: string | null, locale: string) =>
  new Intl.NumberFormat(LOCALES[locale] ?? locale, { ...(currency && { style: "currency", currency }), maximumFractionDigits: 0 }).format(value);

const dmy = (d: string) => d.split("-").reverse().join("/");
export const adsPeriod = ({ from, to }: Pick<AdsQuery, "from" | "to">) => (from === to ? dmy(from) : `${dmy(from)} - ${dmy(to)}`);

type Translate = (key: string, values?: Record<string, string | number>) => string;

/**
 * Chữ đi kèm thẻ, cũng là chữ lưu lại và làm ngữ cảnh cho câu hỏi sau. Đoạn cách nhau dòng trống = tin nhắn riêng trong khung chat:
 * số tổng, rồi chiến dịch tốt, chiến dịch nên xem lại nếu có hỏi (mỗi loại chỉ nêu 1, danh sách và chi phí nằm trong thẻ). `t`: nhóm `assistant.ads` của ngôn ngữ trả lời.
 */
function adsText(card: AdsCard, show: AdsShow, t: Translate, locale: string): string {
  const { campaign, currency, from, messages, spend, to } = card;
  const short = (d: string) => dmy(d).slice(0, 5); // năm đã ghi trên thẻ
  const period = t(from !== to ? "period" : card.live ? "today" : "day", { from: short(from), to: short(to) });
  if (!card.groups.length) return t(campaign ? "noMatch" : "none", { period, campaign });
  const money = (n: number) => adsMoney(n, currency, locale);
  const line = (key: string, verdict: Verdict) => {
    const group = card.groups.find((g) => g.verdict === verdict);
    if (!group) return "";
    return t(key, { name: group.rows[0].name, more: group.count > 1 ? t("others", { n: group.count - 1 }) : "" });
  };
  return [
    t(campaign ? "summaryNamed" : "summary", {
      period, campaign, spend: money(spend), messages: messages.toLocaleString(LOCALES[locale] ?? locale), average: messages ? t("average", { cost: money(spend / messages) }) : "",
    }),
    ...(show === "campaigns" ? [line("goodLine", "good"), line("weakLine", "weak")] : []),
  ].filter(Boolean).join("\n\n");
}

/** Câu trả lời và thẻ, vừa đủ điều được hỏi. Không có chiến dịch nào thì câu chữ là đủ. */
export function adsReply(card: AdsCard, show: AdsShow, t: Translate, locale: string): { answer: string; card?: AdsCard } {
  const answer = adsText(card, show, t, locale);
  if (show === "spend" || !card.groups.length) return { answer };
  return { answer, card: show === "campaigns" ? card : { ...card, groups: [] } };
}
