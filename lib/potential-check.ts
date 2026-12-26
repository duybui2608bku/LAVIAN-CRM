/**
 * Lý do khách tiềm năng chưa đặt lịch (openspec potential-reason-check) — phần thuần, có test. Gọi AI + SMAX ở lib/potential-check-server.ts.
 * AI chỉ gợi ý theo tin nhắn, không đổi dữ liệu khách.
 */
import { z } from "zod";
import { readObjects, type Evidence } from "./booking-check.ts";
import { vnDay } from "./kpi.ts";
import type { ChatMessage } from "./smax-messages.ts";

/** Nhóm theo việc cần làm, xếp theo độ gấp. Mỗi khách đúng 1 lý do, mỗi lý do đúng 1 nhóm. */
export const REASON_GROUPS = ["book", "lavian", "customer", "unknown", "unchecked"] as const;
export type ReasonGroup = (typeof REASON_GROUPS)[number];

const GROUP_OF = {
  ready: "book", // khách muốn đặt mà chưa có lịch
  unanswered: "lavian", // tin cuối là của khách, Lavian chưa trả lời
  not_invited: "lavian", // có trao đổi nhưng chưa mời khách chọn ngày
  price: "customer",
  location: "customer",
  timing: "customer",
  deciding: "customer",
  concern: "customer",
  competitor: "customer",
  postponed: "customer", // đã hẹn rồi huỷ / dời / để qua ngày, chưa hẹn lại
  not_fit: "customer", // không làm được, hoặc Lavian không có dịch vụ
  silent: "unknown",
  unclear: "unknown",
  no_chat: "unknown",
} as const satisfies Record<string, ReasonGroup>;
export type Reason = keyof typeof GROUP_OF;
export const REASONS = Object.keys(GROUP_OF) as Reason[];

export type ReasonAnswer = { verdict: Reason; reason_vi: string; reason_en: string; evidence: Evidence[] };
export type PotentialCheck = ReasonAnswer & { checked_at: string };
export type PotentialRow = {
  id: string;
  full_name: string;
  phone: string;
  staff_id: string | null;
  follow_up_at: string | null;
  created_at: string;
  thread_link: string | null;
  check: PotentialCheck | null;
};

export const reasonGroup = (c: PotentialCheck | null): ReasonGroup => (c ? GROUP_OF[c.verdict] : "unchecked");

const STALE_MS = 24 * 3_600_000;
/** Chưa có kết quả, hoặc kết quả đã quá 24 giờ (khách có thể đã nhắn thêm). Kết quả cũ vẫn hiện trên bảng. */
export const needsReasonCheck = (c: PotentialCheck | null, now: number): boolean => !c || now - Date.parse(c.checked_at) > STALE_MS;

export type ReasonCounts = Record<ReasonGroup, number> & { total: number };
export function countReasonGroups(rows: readonly Pick<PotentialRow, "check">[]): ReasonCounts {
  const n: ReasonCounts = { total: rows.length, book: 0, lavian: 0, customer: 0, unknown: 0, unchecked: 0 };
  for (const r of rows) n[reasonGroup(r.check)]++;
  return n;
}

/** Số khách theo từng lý do, nhiều trước; bỏ lý do không có khách. */
export function countReasons(rows: readonly Pick<PotentialRow, "check">[]): { reason: Reason; n: number }[] {
  const n = new Map<Reason, number>();
  for (const { check } of rows) if (check) n.set(check.verdict, (n.get(check.verdict) ?? 0) + 1);
  return [...n].map(([reason, count]) => ({ reason, n: count })).sort((a, b) => b.n - a.n);
}

const answerSchema = z.object({
  id: z.coerce.number().int(),
  day: z.string().regex(/^\d{2}\/\d{2}\/\d{4}$/).nullable().catch(null),
  verdict: z.enum(REASONS.filter((r) => r !== "no_chat")),
  reason_vi: z.string().trim().min(1),
  reason_en: z.string().trim().min(1),
  evidence: z.array(z.coerce.number().int()).catch([]),
});

/**
 * JSON của AI → lý do từng khách theo thứ tự `chats` (id đếm từ 1); thiếu / sai định dạng / trùng id khác kết quả → null.
 * Máy kiểm lại 3 điều: lý do thuộc về khách phải chỉ ra được tin của khách; "chưa trả lời" thì tin cuối phải là của khách;
 * "muốn đặt" mà ngày khách chốt đã qua (so với `now`, giờ UTC+7) thì là chưa hẹn lại.
 */
export function parseReasons(raw: string, chats: readonly (readonly ChatMessage[])[], now: string): (ReasonAnswer | null)[] {
  const answers = readObjects(raw).flatMap((r) => answerSchema.safeParse(r).data ?? []);
  return chats.map((messages, i) => {
    const same = answers.filter((x) => x.id === i + 1);
    if (new Set(same.map((x) => x.verdict)).size !== 1) return null;
    const a = same[0];
    const evidence = [...new Set(a.evidence)].sort((x, y) => x - y).flatMap((n) => messages[n - 1] ?? []).slice(0, 6)
      .map(({ id, out, text, at, via }) => ({ id, out, text, at, ...(via && { via }) }));
    if (a.verdict === "unanswered" && messages.at(-1)?.out)
      return { verdict: "silent", reason_vi: "Lavian đã nhắn sau cùng, khách chưa trả lời.", reason_en: "Lavian wrote last and the customer has not replied.", evidence };
    const group = GROUP_OF[a.verdict];
    const unproven = (group === "customer" || group === "book") && !evidence.some((e) => !e.out);
    if (a.verdict === "ready" && !unproven && a.day && a.day.split("/").reverse().join("-") < vnDay(now))
      return { verdict: "postponed", reason_vi: `Khách chốt ngày ${a.day}, ngày đó đã qua và chưa hẹn lại.`, reason_en: `The customer agreed to ${a.day}. That day has passed with no new day.`, evidence };
    return { verdict: unproven ? "unclear" : a.verdict, reason_vi: a.reason_vi.slice(0, 1000), reason_en: a.reason_en.slice(0, 1000), evidence };
  });
}
