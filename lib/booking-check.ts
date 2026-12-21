/**
 * Kiểm tra booking ảo (openspec booking-check) — phần thuần, có test. Gọi AI + SMAX ở lib/booking-check-server.ts.
 * AI chỉ gợi ý theo tin nhắn; Thật / Ảo do Telesales Leader kết luận (`review`).
 */
import { z } from "zod";
import { isArrived } from "./kpi.ts";
import type { ChatMessage } from "./smax-messages.ts";

export const VERDICTS = ["agreed", "unclear", "not_agreed", "no_chat"] as const;
export type Verdict = (typeof VERDICTS)[number];
export type Review = "real" | "fake";
export type Evidence = Pick<ChatMessage, "id" | "out" | "text" | "at">;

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

/** Kết quả hiển thị, mỗi lịch đúng 1 loại. Khách đã đến = thật, không cần AI; đổi giờ hẹn sau khi kiểm tra = chưa kiểm tra. */
export const RESULTS = ["unchecked", "not_agreed", "no_chat", "unclear", "agreed", "arrived"] as const;
export type CheckResult = (typeof RESULTS)[number];

export function resultOf(r: Pick<CheckRow, "visit_status" | "scheduled_at" | "check">): CheckResult {
  if (isArrived(r.visit_status)) return "arrived";
  const c = r.check;
  if (!c?.verdict || !c.checked_for || Date.parse(c.checked_for) !== Date.parse(r.scheduled_at)) return "unchecked";
  return c.verdict;
}

export type CheckCounts = Record<CheckResult, number> & { total: number; fake: number };

export function countResults(rows: readonly Pick<CheckRow, "visit_status" | "scheduled_at" | "check">[]): CheckCounts {
  const c: CheckCounts = { total: rows.length, fake: 0, unchecked: 0, not_agreed: 0, no_chat: 0, unclear: 0, agreed: 0, arrived: 0 };
  for (const r of rows) {
    c[resultOf(r)]++;
    if (r.check?.review === "fake") c.fake++;
  }
  return c;
}

/** Che link, email, SĐT và dãy ≥ 9 chữ số (tài khoản, CCCD) trước khi gửi bên thứ ba. Giá tiền "Rp 1.500.000", giờ, ngày giữ nguyên. */
export function maskPrivate(text: string): string {
  return text
    .replace(/https?:\/\/\S+/gi, "[link]")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
    .replace(/(?<!\d)(?:\+?62|0)[\s().-]*8(?:[\s().-]*\d){7,12}(?!\d)/g, "[số]")
    .replace(/\+\d(?:[\s().-]*\d){7,14}/g, "[số]")
    .replace(/\d{9,}|\b\d{4}(?:[ -]\d{2,6}){2,}\b/g, "[số]");
}

/** Giờ VN/WIB (UTC+7) "DD/MM/YYYY HH:mm" — không phụ thuộc múi giờ máy chủ. */
export function localTime(iso: string): string {
  const s = new Date(Date.parse(iso) + 7 * 3_600_000).toISOString();
  return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)} ${s.slice(11, 16)}`;
}

/** Hội thoại đánh số dòng từ 1 (= vị trí trong `messages`); AI trả bằng chứng theo số dòng nên không bịa được câu trích. */
export function numberedChat(messages: readonly ChatMessage[]): string {
  return messages.map((m, i) => {
    const extra = [m.images.length && "[image]", m.files && "[file/voice]"].filter(Boolean).join(" ");
    const text = maskPrivate(m.text.replace(/\s+/g, " ").trim()).slice(0, 600);
    return `${i + 1}. ${localTime(m.at)} ${m.out ? "L" : "C"}: ${[text, extra].filter(Boolean).join(" ")}`;
  }).join("\n");
}

/** Số booking gộp trong 1 request AI. Đo 2026-12-21: 53 booking gộp 5 xong trong 8 giây, gọi từng cái mất hơn 1 phút và vượt 30 request / phút. */
export const BATCH = 5;

const answerSchema = z.object({
  id: z.coerce.number().int(),
  verdict: z.enum(["agreed", "unclear", "not_agreed"]),
  reason_vi: z.string().trim().min(1),
  reason_en: z.string().trim().min(1),
  evidence: z.array(z.coerce.number().int()).catch([]),
});
export type Answer = { verdict: Verdict; reason_vi: string; reason_en: string; evidence: Evidence[] };
export type ChatToJudge = { messages: readonly ChatMessage[]; incomplete: boolean };

/**
 * JSON `{"results":[…]}` của AI → kết quả từng booking theo thứ tự `chats` (id trong JSON đếm từ 1); thiếu / sai định dạng → null.
 * "Đã đồng ý" phải chỉ ra được tin của khách; chưa đọc tới lúc tạo lịch (`incomplete`) thì không kết luận "chưa đồng ý"
 * — cả hai hạ xuống "chưa rõ".
 */
export function parseAnswers(raw: string, chats: readonly ChatToJudge[]): (Answer | null)[] {
  let results: unknown;
  try {
    results = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1)).results;
  } catch { /* results để trống → mọi booking null */ }
  const answers = (Array.isArray(results) ? results : []).flatMap((r) => answerSchema.safeParse(r).data ?? []);
  return chats.map(({ messages, incomplete }, i) => {
    const same = answers.filter((x) => x.id === i + 1);
    if (same.length !== 1) return null; // trùng id = AI lẫn booking, không đoán
    const a = same[0];
    const evidence = [...new Set(a.evidence)].sort((x, y) => x - y).flatMap((n) => messages[n - 1] ?? []).slice(0, 6)
      .map(({ id, out, text, at }) => ({ id, out, text, at }));
    const unproven = a.verdict === "agreed" ? !evidence.some((e) => !e.out) : a.verdict === "not_agreed" && incomplete;
    return {
      verdict: unproven ? "unclear" : a.verdict,
      reason_vi: a.reason_vi.slice(0, 1000),
      reason_en: a.reason_en.slice(0, 1000),
      evidence,
    };
  });
}
