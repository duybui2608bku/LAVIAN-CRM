/**
 * Kiểm tra booking ảo (openspec booking-check) — phần thuần, có test. Gọi AI + SMAX ở lib/booking-check-server.ts.
 * AI chỉ gợi ý theo tin nhắn; Thật / Ảo do Telesales Leader kết luận (`review`).
 */
import { z } from "zod";
import { isArrived } from "./kpi.ts";
import type { ChatMessage } from "./smax-messages.ts";

/**
 * agreed: khách đã chốt lịch này · no_date: khách chưa chốt ngày nào mà vẫn có lịch (ảo) · wrong_date: khách chốt ngày khác ·
 * cancelled: khách từng chốt rồi huỷ / xin dời · unclear: chốt qua điện thoại, tin thoại hoặc thiếu tin cũ · no_chat: khách chưa nhắn gì.
 */
export const VERDICTS = ["agreed", "no_date", "wrong_date", "cancelled", "unclear", "no_chat"] as const;
export type Verdict = (typeof VERDICTS)[number];
export type Review = "real" | "fake";
export type Evidence = Pick<ChatMessage, "id" | "out" | "text" | "at" | "via">;
/** 1 hội thoại SMAX: `page` = page_pid (`waw<số>` / `ig<id>`). */
export type ThreadRef = { page: string; tid: string };

export type BookingCheck = {
  verdict: Verdict | null;
  reason_vi: string | null;
  reason_en: string | null;
  evidence: Evidence[];
  checked_for: string | null;
  checked_at: string | null;
  review: Review | null;
};

export type CheckRow = {
  id: string;
  created_at: string;
  scheduled_at: string;
  visit_status: string;
  booking_confirm: string;
  staff_id: string | null;
  customer: { id: string; full_name: string; phone: string; deposit_amount: number | null; thread_link: string | null };
  check: BookingCheck | null;
};

type Checked = Pick<CheckRow, "visit_status" | "scheduled_at" | "check">;
export type CheckResult = Verdict | "arrived" | "unchecked";

/** Kết quả hiển thị. Khách đã đến = thật, không cần AI; đổi giờ hẹn sau khi kiểm tra hoặc kết quả kiểu cũ = chưa kiểm tra. */
export function resultOf(r: Checked): CheckResult {
  if (isArrived(r.visit_status)) return "arrived";
  const c = r.check;
  if (!c?.verdict || !VERDICTS.includes(c.verdict) || !c.checked_for || Date.parse(c.checked_for) !== Date.parse(r.scheduled_at)) return "unchecked";
  return c.verdict;
}

/** Trạng thái chính, mỗi lịch đúng 1 loại: Ảo · Cần hỏi lại · Ổn · Chưa kiểm tra. Leader đã kết luận thì theo leader. */
export const GROUPS = ["fake", "ask", "ok", "unchecked"] as const;
export type CheckGroup = (typeof GROUPS)[number];

const GROUP_OF: Record<CheckResult, CheckGroup> = {
  no_date: "fake", wrong_date: "ask", cancelled: "ask", unclear: "ask", no_chat: "ask", agreed: "ok", arrived: "ok", unchecked: "unchecked",
};
export function groupOf(r: Checked): CheckGroup {
  const review = r.check?.review;
  return review ? (review === "fake" ? "fake" : "ok") : GROUP_OF[resultOf(r)];
}

export type CheckCounts = Record<CheckGroup, number> & { total: number };

export function countGroups(rows: readonly Checked[]): CheckCounts {
  const c: CheckCounts = { total: rows.length, fake: 0, ask: 0, ok: 0, unchecked: 0 };
  for (const r of rows) c[groupOf(r)]++;
  return c;
}

/** Che link, email, SĐT và dãy ≥ 9 chữ số (tài khoản, CCCD) trước khi gửi bên thứ ba. Giá tiền "Rp 1.500.000", giờ, ngày giữ nguyên. */
export function maskPrivate(text: string, hide: (label: string, value: string) => string = (label) => label): string {
  const as = (label: string) => (value: string) => hide(label, value);
  return text
    .replace(/https?:\/\/\S+/gi, as("[link]"))
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, as("[email]"))
    .replace(/(?<!\d)(?:\+?62|0)[\s().-]*8(?:[\s().-]*\d){7,12}(?!\d)/g, as("[số]"))
    .replace(/\+\d(?:[\s().-]*\d){7,14}/g, as("[số]"))
    .replace(/\d{9,}|\b\d{4}(?:[ -]\d{2,6}){2,}\b/g, as("[số]"));
}

/** Che như `maskPrivate` nhưng điền lại được: chỗ che thành `⟦1⟧`, `⟦2⟧`…; `restore` trả lại chữ gốc (dùng khi dịch tin nhắn). */
export function reversibleMask() {
  const values: string[] = [];
  return {
    mask: (text: string) => maskPrivate(text, (_, value) => `⟦${values.push(value)}⟧`),
    restore: (text: string) => text.replace(/⟦\s*(\d+)\s*⟧/g, (all, n) => values[Number(n) - 1] ?? all),
  };
}

/** Giờ VN/WIB (UTC+7) "DD/MM/YYYY HH:mm" — không phụ thuộc múi giờ máy chủ. */
export function localTime(iso: string): string {
  const s = new Date(Date.parse(iso) + 7 * 3_600_000).toISOString();
  return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)} ${s.slice(11, 16)}`;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Như `localTime`, thêm thứ đứng trước để AI hiểu "Sabtu", "besok". */
export const localDayTime = (iso: string): string =>
  `${DAYS[new Date(Date.parse(iso) + 7 * 3_600_000).getUTCDay()]} ${localTime(iso)}`;

/** `waw…4943` → `WA-4943`, `ig…` → `IG`. */
export const channelOf = (page: string): string => page.startsWith("waw") ? `WA-${page.slice(-4)}` : "IG";

/** Hội thoại đang gắn với khách đứng đầu, rồi tới các hội thoại tìm theo SĐT; bỏ trùng. */
export function uniqueRefs(linked: ThreadRef | null, found: readonly ThreadRef[]): ThreadRef[] {
  const all = linked ? [linked, ...found] : found;
  return [...new Map(all.map((r) => [`${r.page}|${r.tid}`, r])).values()];
}

export type Chat = { ref: ThreadRef; messages: ChatMessage[]; incomplete: boolean };
/** Ghép các hội thoại của 1 khách theo thời gian. Có từ 2 kênh trở lên thì ghi kênh vào từng tin. */
export function mergeChats(chats: readonly Chat[]): { messages: ChatMessage[]; incomplete: boolean } {
  const used = chats.filter((c) => c.messages.length);
  const messages = used.flatMap((c) => used.length > 1 ? c.messages.map((m) => ({ ...m, via: channelOf(c.ref.page) })) : c.messages);
  return { messages: messages.sort((a, b) => Date.parse(a.at) - Date.parse(b.at)), incomplete: chats.some((c) => c.incomplete) };
}

/** Hội thoại đánh số dòng từ 1 (= vị trí trong `messages`); AI trả bằng chứng theo số dòng nên không bịa được câu trích. */
export function numberedChat(messages: readonly ChatMessage[]): string {
  return messages.map((m, i) => {
    const extra = [m.images.length && "[image]", m.files && "[file/voice]"].filter(Boolean).join(" ");
    const text = maskPrivate(m.text.replace(/\s+/g, " ").trim()).slice(0, 600);
    return `${i + 1}. ${localDayTime(m.at)}${m.via ? ` [${m.via}]` : ""} ${m.out ? "L" : "C"}: ${[text, extra].filter(Boolean).join(" ")}`;
  }).join("\n");
}

/** Số booking gộp trong 1 request AI. Đo 2026-12-21: 53 booking gộp 5 xong trong 8 giây, gọi từng cái mất hơn 1 phút và vượt 30 request / phút. */
export const BATCH = 5;

const answerSchema = z.object({
  id: z.coerce.number().int(),
  day: z.string().regex(/^\d{2}\/\d{2}\/\d{4}$/).nullable().catch(null),
  verdict: z.enum(["agreed", "no_date", "wrong_date", "cancelled", "unclear"]),
  reason_vi: z.string().trim().min(1),
  reason_en: z.string().trim().min(1),
  evidence: z.array(z.coerce.number().int()).catch([]),
});
export type Answer = { verdict: Verdict; reason_vi: string; reason_en: string; evidence: Evidence[] };
export type ChatToJudge = { messages: readonly ChatMessage[]; incomplete: boolean };

/**
 * Đọc từng kết quả riêng: 1 dòng hỏng không làm mất cả lô, chữ thừa quanh JSON bỏ qua.
 * Model hay viết hỏng đúng 1 kiểu `"verdict":"no_date":"",` (đo 2026-12-22: 6/11 lô) → sửa lại trước khi đọc.
 */
export function readObjects(raw: string): unknown[] {
  const fixed = raw.replace(/("verdict"\s*:\s*"\w+")\s*:\s*(?:""\s*,)?/g, "$1,");
  return (fixed.match(/\{\s*"id"[^{}]*\}/g) ?? []).flatMap((o) => {
    try { return [JSON.parse(o)]; } catch { return []; }
  });
}

/**
 * JSON `{"results":[…]}` của AI → kết quả từng booking theo thứ tự `chats` (id trong JSON đếm từ 1); thiếu / sai định dạng → null.
 * AI ghi cả ngày khách chốt (`day`); máy tự so với ngày hẹn vì AI hay nêu đúng ngày mà vẫn kết luận "chốt ngày khác".
 * "Đã chốt" phải chỉ ra được tin của khách; chưa đọc tới lúc tạo lịch (`incomplete`) thì không kết luận "chưa chốt ngày"
 * — cả hai hạ xuống "unclear".
 */
export function parseAnswers(raw: string, chats: readonly (ChatToJudge & { scheduled_at: string })[]): (Answer | null)[] {
  const answers = readObjects(raw).flatMap((r) => answerSchema.safeParse(r).data ?? []);
  return chats.map(({ messages, incomplete, scheduled_at }, i) => {
    const same = answers.filter((x) => x.id === i + 1);
    if (new Set(same.map((x) => `${x.verdict}|${x.day}`)).size !== 1) return null; // thiếu, hoặc trùng id mà khác kết quả = AI lẫn booking, không đoán
    const a = same[0];
    const evidence = [...new Set(a.evidence)].sort((x, y) => x - y).flatMap((n) => messages[n - 1] ?? []).slice(0, 6)
      .map(({ id, out, text, at, via }) => ({ id, out, text, at, ...(via && { via }) }));
    const verdict = !a.day ? a.verdict
      : a.verdict === "no_date" ? "unclear" // tự mâu thuẫn, thường là khách còn lưỡng lự về ngày đó
      : a.day === localTime(scheduled_at).slice(0, 10) ? "agreed"
      : a.verdict === "agreed" ? "wrong_date" : a.verdict;
    // Kết luận đã đổi thì lý do của AI không còn khớp.
    const fixed = a.day && verdict !== a.verdict && verdict !== "unclear";
    const unproven = verdict === "agreed" ? !evidence.some((e) => !e.out) : verdict === "no_date" && incomplete;
    return {
      verdict: unproven ? "unclear" : verdict,
      reason_vi: fixed ? `Khách chốt ngày ${a.day}.` : a.reason_vi.slice(0, 1000),
      reason_en: fixed ? `The customer settled on ${a.day}.` : a.reason_en.slice(0, 1000),
      evidence,
    };
  });
}

/** Kết quả sau lần hỏi thứ 2. Chỉ 1 trong 2 lần nói "chưa chốt ngày" thì chưa đủ để gọi là ảo: theo lần kia; lần 1 hỏng mà lần 2 nói ảo → chưa rõ. */
export function confirmFake(first: Answer | null, second: Answer | null): Answer | null {
  if (!second) return null;
  return !first && second.verdict === "no_date" ? { ...second, verdict: "unclear" } : second;
}
