/** Tin nhắn gần nhất của 1 hội thoại SMAX (WhatsApp/Instagram). `fetchThreadMessages` CHỈ chạy server (env `SMAX_TOKEN`). */
import { memo, ttlCache } from "./ttl-cache.ts";
import { te } from "./errors/translate.ts";

const BIZ_API = "https://api.smax.ai/bizs/lavianbeautycenter";
export const MESSAGE_LIMIT = 30;

export type ChatMessage = {
  id: string;
  /** true = page Lavian gửi; false = khách gửi. */
  out: boolean;
  text: string;
  at: string;
  images: { src: string; thumb: string }[];
  /** Số tệp đính kèm không phải ảnh (template, video, file…) — chỉ hiện nhãn. */
  files: number;
  /** Tin gửi từ SMAX: id tài khoản SMAX của nhân viên (khớp `profiles.smax_user_id`); gửi từ điện thoại / tự động → không có. */
  author?: string;
  /** Kênh của tin (`IG` / `WA-4943`), chỉ có khi ghép nhiều hội thoại của 1 khách. */
  via?: string;
};

/** 1 hội thoại khác của khách: `channel` = `IG` / `WA-4943`. */
export type OtherChat = { link: string; channel: string; messages: ChatMessage[] };

type RawAttachment = { url?: string; thumbnail?: string; url_preview?: string; type?: string; mime_type?: string };
type RawMessage = {
  id: string;
  page_pid: string;
  sender_pid: string;
  platform: string;
  message?: string;
  created_at: string;
  author_id?: string;
  [platform: string]: unknown;
};

/** page_pid + tid từ link hội thoại `https://smax.ai/bizs/<biz>/chats/<page_pid>?tid=<tid>`; link lạ → null. */
export function threadRef(link: string | null | undefined): { page: string; tid: string } | null {
  if (!link) return null;
  try {
    const url = new URL(link);
    const page = url.pathname.match(/\/chats\/((?:waw|ig)\d+)$/)?.[1];
    const tid = url.searchParams.get("tid");
    return page && tid ? { page, tid } : null;
  } catch {
    return null;
  }
}

/** Ngược với `threadRef`: link mở hội thoại trên SMAX. */
export const threadLink = ({ page, tid }: { page: string; tid: string }) =>
  `https://smax.ai/bizs/lavianbeautycenter/chats/${page}?tid=${encodeURIComponent(tid)}`;

/** Payload SMAX (mới nhất trước) → tin gọn, cũ nhất trước; bỏ tin rỗng. Ảnh nằm ở `<platform>.attachments`. */
export function toChatMessages(raw: RawMessage[]): ChatMessage[] {
  return raw
    .map((m) => {
      const atts = (m[m.platform] as { attachments?: RawAttachment[] } | undefined)?.attachments ?? [];
      const images = atts
        .filter((a) => (a.type ?? a.mime_type) === "image" && a.url)
        .map((a) => ({ src: a.url!, thumb: a.thumbnail ?? a.url_preview ?? a.url! }));
      return {
        id: m.id,
        out: m.sender_pid === m.page_pid,
        text: m.message?.trim() ?? "",
        at: m.created_at,
        images,
        files: atts.length - images.length,
        ...(m.sender_pid === m.page_pid && typeof m.author_id === "string" ? { author: m.author_id } : {}),
      };
    })
    .filter((m) => m.text || m.images.length || m.files)
    .reverse();
}

/** `limit` tin gần nhất (mặc định 30) của hội thoại theo link lưu ở `customers.thread.link`. */
export async function fetchThreadMessages(link: string | null | undefined, limit = MESSAGE_LIMIT): Promise<ChatMessage[]> {
  const ref = threadRef(link);
  if (!ref) throw new Error(await te("noSmaxThread"));
  return fetchMessagesByRef(ref, limit);
}

/** `limit` tin gần nhất (mặc định 30, SMAX trả tối đa 20) của hội thoại `tid` trong trang `page` (page_pid). `before`: chỉ tin cũ hơn mốc này. */
export async function fetchMessagesByRef(ref: { page: string; tid: string }, limit = MESSAGE_LIMIT, before?: string): Promise<ChatMessage[]> {
  const token = process.env.SMAX_TOKEN ?? "";
  if (!token) throw new Error(await te("missingSmaxToken"));
  const res = await fetch(
    `${BIZ_API}/pages/${ref.page}/threads/${encodeURIComponent(ref.tid)}/messages?sort=-created_at&limit=${limit}${before ? `&before=${encodeURIComponent(before)}` : ""}`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(15_000) },
  );
  const json = (await res.json().catch(() => null)) as { message?: string; data?: RawMessage[] } | null;
  if (!res.ok || !Array.isArray(json?.data))
    throw new Error(res.status === 401 ? await te("badSmaxToken") : (json?.message ?? `SMAX API ${res.status}`), { cause: res.status }); // 404 = không có hội thoại này
  return toChatMessages(json.data);
}

/** 1 lần đọc hội thoại cho CSKH: giờ tin Lavian gửi gần nhất (ms, null = chưa có) + tin cuối (null = hội thoại trống). */
export type ThreadSnapshot = { lastOutAt: number | null; last: ChatMessage | null };

// CSKH: trang render lại sau mỗi thao tác (revalidatePath) → giữ tin 30 giây để không đọc lại SMAX từng khách.
// Tin vừa nhắn trên SMAX có thể hiện trễ tối đa 30 giây.
const snapshotCache = ttlCache<ChatMessage[]>(30_000);

/**
 * Ảnh chụp `limit` tin gần nhất của từng hội thoại (cache 30 giây). Lỗi đọc → không có khoá trong Map.
 * Tải song song tối đa 8 luồng (SMAX hay 502 khi cao hơn).
 */
export async function threadSnapshots(links: string[], limit = MESSAGE_LIMIT): Promise<Map<string, ThreadSnapshot>> {
  const out = new Map<string, ThreadSnapshot>();
  const queue = [...new Set(links)];
  await Promise.all(Array.from({ length: Math.min(8, queue.length) }, async () => {
    for (let link = queue.shift(); link; link = queue.shift()) {
      const msgs = await memo(snapshotCache, `${limit}|${link}`, () => fetchThreadMessages(link, limit)).catch(() => null);
      if (!msgs) continue;
      const sent = msgs.filter((x) => x.out).at(-1)?.at;
      out.set(link, { lastOutAt: sent ? Date.parse(sent) : null, last: msgs.at(-1) ?? null });
    }
  }));
  return out;
}
