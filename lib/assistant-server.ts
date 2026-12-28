import "server-only";

import { createTranslator } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";

import { getAdsStats } from "@/app/(app)/marketing/actions";
import {
  buildQuestion, buildSystem, canAskData, docIds, HISTORY_TURNS, parseReply, rateLimiter, replyLinks, screenOf, withFixed, type Ask, type AssistantTurn, type ReplyLang, type ReplyStatus,
} from "@/lib/assistant";
import { adsReply, buildAdsCard, dailyRange, type AdsCard, type AdsQuery, type AdsShow } from "@/lib/assistant-ads";
import { renderData, type DataQuery, type DataRow } from "@/lib/assistant-data";
import { docSections, pickDocs, type AssistantDoc } from "@/lib/assistant-docs";
import { BEEKNOEE_API, BEEKNOEE_MODEL } from "@/lib/beeknoee";
import { maskPrivate } from "@/lib/booking-check";
import { vnToday } from "@/lib/cards";
import { localizeDoc } from "@/lib/document-categories";
import { AppError, normalizeError } from "@/lib/errors";
import { te } from "@/lib/errors/translate";
import { getMoney } from "@/lib/exchange-rate";
import { fetchFbAdsDaily } from "@/lib/marketing";
import type { Viewer } from "@/lib/menu";
import { createAdminClient } from "@/lib/supabase/admin";
import { must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { DOCUMENT_TITLES, type DocumentRecord } from "@/types/document";

/** Model đầu lỗi, chậm hoặc trả sai định dạng thì hỏi model sau (nhà cung cấp khác). */
const MODELS = [
  { model: BEEKNOEE_MODEL, timeout: 20_000 },
  { model: "bee-tok/deepseek-v4.1-flash", timeout: 25_000 },
] as const; // tổng dưới maxDuration 60 giây của route

/** Chặn một người hỏi dồn dập: mỗi câu đều tốn tiền, và key có hạn mức request / phút dùng chung với Kiểm tra booking. */
const allow = rateLimiter(8, 60_000);

async function askModel(key: string, { model, timeout }: (typeof MODELS)[number], system: string, content: string, docs: readonly AssistantDoc[], data: boolean) {
  const res = await fetch(BEEKNOEE_API, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(timeout),
    body: JSON.stringify({
      model, temperature: 0, max_tokens: 1200, reasoning_effort: "none", response_format: { type: "json_object" },
      messages: [{ role: "system", content: system }, { role: "user", content }],
    }),
  }).catch(() => null); // hết giờ chờ / rớt mạng
  if (res?.status === 401 || res?.status === 403) throw new AppError(await te("badBeeknoeeKey"));
  const json = res?.ok ? ((await res.json().catch(() => null)) as { choices?: { message?: { content?: string } }[] } | null) : null;
  const reply = parseReply(json?.choices?.[0]?.message?.content ?? "", docs, data);
  if (!reply) console.warn(`[app] ASSISTANT: ${model} ${res ? `HTTP ${res.status}` : "không trả lời"}`);
  return reply;
}

type Asker = Viewer & { id: string };
type Row = { id: string; question: string; status: ReplyStatus; answer: string; sources: string[]; card?: AdsCard | null };

/** Cuộc trò chuyện: sau 6 tiếng không hỏi thì coi là cuộc mới, chào lại và không gửi câu cũ cho AI. */
const SESSION = 6 * 3_600_000;

/** Các lượt gần nhất chưa xoá của một người, cũ → mới, trong `within` ms. Lọc user_id vì RLS cho quản trị viên đọc của mọi người. */
async function ownRows(userId: string, limit: number, within = Infinity): Promise<Row[]> {
  const db = await createClient();
  const since = new Date(within === Infinity ? 0 : Date.now() - within).toISOString();
  const rows = must(await db.from("assistant_messages").select("*") // không kể tên cột: `card` chưa có trong DB (chưa chạy migration) vẫn đọc được
    .eq("user_id", userId).is("cleared_at", null).gte("created_at", since).order("created_at", { ascending: false }).limit(limit)
    .overrideTypes<Row[], { merge: false }>());
  return rows.reverse();
}

type Titles = Map<string, string>;
const toTurn = ({ id, question, status, answer, sources, card }: Row, viewer: Viewer, messages: Parameters<typeof replyLinks>[2], titles: Titles): AssistantTurn =>
  ({ id, question, reply: { status, answer, links: replyLinks(sources, viewer, messages, titles), ...(card && { card }) } });

/** Mọi tài liệu người đang đăng nhập xem được (RLS), theo ngôn ngữ giao diện như trang Tài liệu. Đọc lại mỗi câu: vừa sửa là trợ lý biết ngay. */
async function readableDocs(locale: string): Promise<AssistantDoc[]> {
  const db = await createClient();
  const rows = must(await db.from("documents").select(`id,title,content,video_path,${DOCUMENT_TITLES},content_en,content_id`).order("title"));
  return (rows as unknown as DocumentRecord[]).map((r) => localizeDoc(r, locale)).map((d) => ({ id: d.id, title: d.title, sections: docSections(d.content) }));
}

export async function recentTurns(viewer: Asker): Promise<AssistantTurn[]> {
  const [rows, messages, locale, db] = await Promise.all([ownRows(viewer.id, 30), getMessages(), getLocale(), createClient()]);
  const ids = [...new Set(rows.flatMap((r) => docIds(r.sources)))];
  // Qua RLS: tài liệu đã xoá hoặc không còn được xem thì không hiện link.
  const docs = ids.length ? must(await db.from("documents").select(`id,title,video_path,${DOCUMENT_TITLES}`).in("id", ids)) : [];
  const titles: Titles = new Map(docs.map((d) => [d.id, localizeDoc(d, locale).title]));
  return rows.map((r) => toTurn(r, viewer, messages, titles));
}

/** Ẩn khỏi khung chat và khỏi ngữ cảnh gửi AI; quản trị viên vẫn thấy ở trang Câu hỏi trợ lý. */
export async function clearTurns(userId: string): Promise<void> {
  const { error } = await createAdminClient().from("assistant_messages")
    .update({ cleared_at: new Date().toISOString() }).eq("user_id", userId).is("cleared_at", null);
  if (error) throw new AppError(error.message, { code: error.code, cause: error });
}

/** Chạy câu SELECT của trợ lý bằng phiên của quản trị viên: DB tự kiểm quyền và chỉ cho đọc schema `assistant`. */
async function runQuery({ sql }: DataQuery): Promise<DataRow[]> {
  const db = await createClient();
  const { data, error } = await db.rpc("assistant_query", { p_sql: sql });
  if (error) throw new Error(error.message);
  return data as DataRow[];
}

/** Số quảng cáo như trang Marketing (`getAdsStats` tự kiểm quyền). Facebook lỗi thì ném: thiếu một phần là số sai. */
async function runAds({ show, ...q }: AdsQuery & { show: AdsShow }): Promise<AdsCard> {
  const today = vnToday();
  const query = { ...q, to: q.from <= today && q.to > today ? today : q.to };
  const [stats, daily] = await Promise.all([
    getAdsStats(query.from, query.to),
    query.campaign || show === "spend" ? null : fetchFbAdsDaily(dailyRange(query).start, query.to),
  ]);
  const error = stats.error ?? stats.errors.campaigns ?? (stats.spend == null ? stats.errors.fb : undefined);
  if (error || !stats.campaigns) throw new Error(error);
  return buildAdsCard(query, today, { ...stats, campaigns: stats.campaigns, days: daily?.days ?? new Map() });
}

export async function askAssistant(viewer: Asker, { question, ...screen }: Ask): Promise<AssistantTurn> {
  const key = process.env.BEEKNOEE_API_KEY;
  if (!key) throw new AppError(await te("missingBeeknoeeKey"));
  if (!allow(viewer.id)) throw new AppError(await te("assistantTooFast"), { code: "RATE_LIMIT", status: 429 });
  // DB lỗi lúc đọc lịch sử, tài liệu hoặc lúc lưu thì vẫn trả lời, chỉ ghi log.
  const warn = (e: unknown) => console.warn("[app] ASSISTANT: DB", e);
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  const [history, all] = await Promise.all([
    ownRows(viewer.id, HISTORY_TURNS, SESSION).catch((e): Row[] => (warn(e), [])),
    readableDocs(locale).catch((e): AssistantDoc[] => (warn(e), [])),
  ]);
  // Kèm câu trước để câu nối tiếp ("còn nửa ngày thì sao") vẫn chọn đúng đoạn.
  const docs = pickDocs(all, `${history.at(-1)?.question ?? ""} ${question}`);
  const data = canAskData(viewer);
  const system = buildSystem(viewer, messages, locale, docs, vnToday());
  const content = buildQuestion(question, history, screenOf(screen, messages, docs));
  let failed = ""; // câu SQL vừa hỏng: gửi kèm cho model sau sửa
  for (const m of MODELS) {
    let reply = await askModel(key, m, system, content + failed, docs, data);
    if (!reply) continue;
    const { lang, query, ads } = reply;
    let card: AdsCard | undefined;
    const replyMessages = lang && lang !== locale ? (await import(`@/messages/${lang}.json`)).default : messages;
    if (ads) {
      const spoken = lang ?? (locale as ReplyLang);
      const translate = createTranslator({ locale: spoken, messages: replyMessages as Record<string, never>, namespace: "assistant.ads" as never }) as unknown as Parameters<typeof adsReply>[2];
      try {
        const said = adsReply(await runAds(ads), ads.show, translate, spoken);
        card = said.card;
        reply = { ...reply, answer: said.answer };
      } catch (e) {
        reply = { ...reply, answer: translate("failed", { error: normalizeError(e).message }), next: [] };
      }
    }
    if (query) {
      try {
        reply = { ...reply, answer: renderData(query, await runQuery(query), replyMessages, lang ?? (locale as ReplyLang), await getMoney()) };
      } catch (e) {
        const { message } = e as Error;
        console.warn(`[app] ASSISTANT: SQL ${m.model}: ${message}\n${query.sql}`);
        failed = `\n<sql_error>\nCâu SQL trước bị lỗi, viết lại cho đúng.\nSQL: ${query.sql}\nLỗi: ${message}\n</sql_error>`;
        if (m !== MODELS.at(-1)) continue;
        reply = { status: "unknown", answer: "", sources: [], lang };
      }
    }
    const { status, sources } = reply;
    const row: Row = { id: crypto.randomUUID(), question: maskPrivate(question), status, sources, answer: withFixed(reply, replyMessages, question), ...(card && { card }) };
    const { error } = await createAdminClient().from("assistant_messages").insert({ ...row, user_id: viewer.id });
    if (error) warn(error.message);
    const turn = toTurn(row, viewer, messages, new Map(docs.map((d) => [d.id, d.title])));
    return { ...turn, reply: { ...turn.reply, next: reply.next } };
  }
  throw new AppError(await te("aiOverloaded"), { code: "AI_BUSY", status: 503 });
}
