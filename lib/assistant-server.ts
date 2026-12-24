import "server-only";

import { getLocale, getMessages } from "next-intl/server";

import {
  buildQuestion, buildSystem, HISTORY_TURNS, parseReply, rateLimiter, replyLinks, type AssistantTurn, type ReplyStatus,
} from "@/lib/assistant";
import { maskPrivate } from "@/lib/booking-check";
import { AppError } from "@/lib/errors";
import { te } from "@/lib/errors/translate";
import type { Viewer } from "@/lib/menu";
import { createAdminClient } from "@/lib/supabase/admin";
import { must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

/** Beeknoee (chuẩn OpenAI). Model đầu lỗi, chậm hoặc trả sai định dạng thì hỏi model sau. */
const API = "https://platform.beeknoee.com/api/v1/chat/completions";
const MODELS = [
  { model: "bee-tok/deepseek-v4.1-flash-1214", timeout: 20_000 },
  { model: "bee-tok/deepseek-v4.1-flash", timeout: 25_000 },
] as const; // tổng dưới maxDuration 60 giây của route

/** Hạn mức chung của key là 30 request / phút, dùng cả cho Kiểm tra booking. */
const allow = rateLimiter(8, 60_000);

async function askModel(key: string, { model, timeout }: (typeof MODELS)[number], system: string, content: string) {
  const res = await fetch(API, {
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
  const reply = parseReply(json?.choices?.[0]?.message?.content ?? "");
  if (!reply) console.warn(`[app] ASSISTANT: ${model} ${res ? `HTTP ${res.status}` : "không trả lời"}`);
  return reply;
}

type Asker = Viewer & { id: string };
type Row = { id: string; question: string; status: ReplyStatus; answer: string; sources: string[] };

/** Các lượt gần nhất chưa xoá của một người, cũ → mới. Lọc user_id vì RLS cho quản trị viên đọc của mọi người. */
async function ownRows(userId: string, limit: number): Promise<Row[]> {
  const db = await createClient();
  const rows = must(await db.from("assistant_messages").select("id,question,status,answer,sources")
    .eq("user_id", userId).is("cleared_at", null).order("created_at", { ascending: false }).limit(limit)
    .overrideTypes<Row[], { merge: false }>());
  return rows.reverse();
}

const toTurn = ({ id, question, status, answer, sources }: Row, viewer: Viewer, messages: Parameters<typeof replyLinks>[2]): AssistantTurn =>
  ({ id, question, reply: { status, answer, links: replyLinks(sources, viewer, messages) } });

export async function recentTurns(viewer: Asker): Promise<AssistantTurn[]> {
  const [rows, messages] = await Promise.all([ownRows(viewer.id, 30), getMessages()]);
  return rows.map((r) => toTurn(r, viewer, messages));
}

/** Ẩn khỏi khung chat và khỏi ngữ cảnh gửi AI; quản trị viên vẫn thấy ở trang Câu hỏi trợ lý. */
export async function clearTurns(userId: string): Promise<void> {
  const { error } = await createAdminClient().from("assistant_messages")
    .update({ cleared_at: new Date().toISOString() }).eq("user_id", userId).is("cleared_at", null);
  if (error) throw new AppError(error.message, { code: error.code, cause: error });
}

export async function askAssistant(viewer: Asker, question: string): Promise<AssistantTurn> {
  const key = process.env.BEEKNOEE_API_KEY;
  if (!key) throw new AppError(await te("missingBeeknoeeKey"));
  if (!allow(viewer.id)) throw new AppError(await te("assistantTooFast"), { code: "RATE_LIMIT", status: 429 });
  // DB lỗi lúc đọc hoặc lưu lịch sử thì vẫn trả lời, chỉ ghi log.
  const warn = (e: unknown) => console.warn("[app] ASSISTANT: lịch sử", e);
  const [locale, messages, history] = await Promise.all([
    getLocale(), getMessages(), ownRows(viewer.id, HISTORY_TURNS).catch((e): Row[] => (warn(e), [])),
  ]);
  const system = buildSystem(viewer, messages, locale);
  const content = buildQuestion(question, history);
  for (const m of MODELS) {
    const reply = await askModel(key, m, system, content);
    if (!reply) continue;
    const row: Row = { id: crypto.randomUUID(), question: maskPrivate(question), ...reply };
    const { error } = await createAdminClient().from("assistant_messages").insert({ ...row, user_id: viewer.id });
    if (error) warn(error.message);
    return toTurn(row, viewer, messages);
  }
  throw new AppError(await te("aiOverloaded"), { code: "AI_BUSY", status: 503 });
}
