/** Lấy hội thoại SMAX cho Báo cáo Smax — CHỈ server (env `SMAX_TOKEN`). Logic tính ở lib/smax-inbox.ts. */
import { addDays } from "./date-presets";
import { fetchMessagesByRef } from "./smax-messages";
import { buildInboxReport, createdIn, igPhoneIndex, igPhones, findPhones, normPhone, inboxDateRange, replyStats, untilToday, POTENTIAL_ALIASES, type IgByPhone, type InboxReport, type InboxThread, type ReplyStats } from "./smax-inbox";
import type { ThreadRef } from "./booking-check";
import { hedge } from "./hedge.ts";
import { memo, ttlCache } from "./ttl-cache.ts";
import { te } from "@/lib/errors/translate";

const THREADS_API = "https://api.smax.ai/bizs/lavianbeautycenter/threads";
const IG_PAGE = "ig17841474444790127";
// 6 số WhatsApp + Instagram (danh sách page SMAX của biz, đã kiểm 2026-11-16).
const WA_PAGES = [
  "waw6285923553637",
  "waw6285923553660",
  "waw6285281304943",
  "waw6281918453455",
  "waw6281188031791",
  "waw6281111858630",
];
const PAGE_PIDS = [...WA_PAGES, IG_PAGE];
const PAGE_SIZE = 500; // SMAX nhận tối đa ~500 (1000 → 400).
const MAX_PAGES = 50; // mỗi ngày — vượt thì báo lỗi thay vì ra số thiếu.
const SLICE_MS = 86_400_000; // chia khoảng ngày theo từng ngày để tải song song
// Đo 2026-11-17 (30 ngày ~5000 hội thoại): tuần tự ~20s → 8 luồng ~4s. Cao hơn dễ bị SMAX trả 502.
const CONCURRENCY = 8;
const RETRIES = 3;
const TIMEOUT = 45_000; // tổng thời gian cho 1 lượt đọc, gồm mọi lần thử lại (route tối đa 60 giây)
// SMAX treo ngẫu nhiên từng lượt (đo 2026-12-25: ~1/30 lượt mất 6–10 giây, các lượt cùng lúc vẫn ~0,3 giây)
// Đo 2026-12-30: có đợt SMAX nghẽn cả loạt 40 giây tới hơn 2 phút, lượt gửi sau có khi về trước lượt cũ.
// → chưa trả lời thì gọi thêm lượt song song ở giây 2,5 / 7,5 / 17,5 / 37,5 (thưa dần để không dồn tải), lấy lượt về trước.
const HEDGE_AFTER = 2_500;
const HEDGE_MAX = 5;
// Lúc nghẽn SMAX còn trả danh sách rỗng kèm mã 201 (đo 2026-12-30). Cả 7 kênh không có hội thoại nào chỉ đúng với
// vài giờ đầu ngày (0h–6h có thể rỗng thật) → ngày bắt đầu từ 10 giờ tới 14 ngày trước mà rỗng thì báo lỗi, không ra số 0 sai.
const EMPTY_OK_MS = 10 * 3_600_000;
const EMPTY_CHECK_MS = 14 * 86_400_000;
const IG_GRACE = 2_000; // báo cáo chờ lượt tra SĐT IG (phụ) thêm tối đa ngần này

type ThreadsRes = { status?: number; message?: string; data?: InboxThread[] };

/** POST có thử lại khi SMAX quá tải (429/5xx), treo hoặc rớt mạng. */
async function post(body: string, token: string): Promise<Response> {
  const deadline = AbortSignal.timeout(TIMEOUT);
  for (let attempt = 1; ; attempt++) {
    const res = await hedge((signal) => fetch(THREADS_API, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store",
      body,
      signal: AbortSignal.any([signal, deadline]),
      // Đọc hết nội dung ngay ở đây để đứt giữa chừng cũng được thử lại.
    }).then(async (r) => new Response(await r.arrayBuffer(), { status: r.status })), HEDGE_AFTER, HEDGE_MAX)
      .catch((e: Error) => (attempt < RETRIES && !deadline.aborted ? null : Promise.reject(e)));
    if (res && (res.ok || attempt >= RETRIES || (res.status !== 429 && res.status < 500))) return res;
    await new Promise((r) => setTimeout(r, 400 * attempt));
  }
}

export type ThreadsQuery = {
  /** true: lọc/sắp theo NGÀY TẠO hội thoại (khách mới); false: theo tin nhắn mới nhất. */
  byCreated?: boolean;
  /** Chỉ hội thoại có 1 trong các tag (OR). */
  tags?: string[];
  /** Chỉ các trang này (mặc định: 6 số WA + IG). */
  pages?: string[];
};

// Báo cáo SMAX + Marketing cùng khoảng ngày dùng chung 1 lượt tải; số liệu trễ tối đa 2 phút (nút Làm mới → `fresh`).
const threadsCache = ttlCache<InboxThread[]>(2 * 60_000, 50);

/** Hội thoại WA + IG trong khoảng ngày (theo ngày tạo hoặc theo tin nhắn mới nhất), đã bỏ trùng. Cache 2 phút; `fresh` tải lại. */
export function fetchInboxThreads(from: string, to: string, query: ThreadsQuery = {}, fresh = false): Promise<InboxThread[]> {
  const key = JSON.stringify([from, to, query.byCreated ?? false, query.tags ?? [], query.pages ?? PAGE_PIDS]);
  return memo(threadsCache, key, () => loadInboxThreads(from, to, query, fresh), fresh);
}

// Từng ngày đã tải xong, chỉ giữ khi cả khoảng chưa xong: 1 ngày bị SMAX treo thì lượt thử lại chỉ tải ngày còn thiếu.
const slicesCache = ttlCache<InboxThread[]>(3 * 60_000, 200);

async function loadInboxThreads(from: string, to: string, { byCreated = false, tags = [], pages = PAGE_PIDS }: ThreadsQuery, fresh = false): Promise<InboxThread[]> {
  const token = process.env.SMAX_TOKEN ?? "";
  if (!token) throw new Error(await te("missingSmaxToken"));

  /** Tải hết 1 lát [start, end] (phân trang tuần tự trong lát). */
  async function fetchSlice(start: string, sliceEnd: string): Promise<InboxThread[]> {
    const out = new Map<string, InboxThread>();
    let end = sliceEnd;
    let after = "";
    for (let page = 0; page < MAX_PAGES; page++) {
      const res = await post(
        JSON.stringify({
          page_pids: pages,
          group_id: null,
          keyword: null,
          tags,
          ...(tags.length ? { tags_condition: "OR" } : {}),
          tags_to_exclude: [],
          sort: "desc",
          sort_by_created_at: byCreated,
          types: [],
          dateRange: [start, end],
          post_ids: null,
          ad_ids: [],
          users: [],
          limit: PAGE_SIZE,
          after,
          before: "",
        }),
        token,
      );
      const json = (await res.json().catch(() => null)) as ThreadsRes | null;
      if (!res.ok || !Array.isArray(json?.data))
        throw new Error(
          res.status === 401 ? await te("badSmaxToken") : (json?.message ?? `SMAX API ${res.status}`),
        );
      const data = json.data;
      const age = Date.now() - Date.parse(start);
      if (!data.length && !page && !tags.length && pages === PAGE_PIDS && age > EMPTY_OK_MS && age < EMPTY_CHECK_MS)
        throw new Error(await te("smaxEmpty"));
      let added = 0;
      for (const t of data)
        if (!out.has(t.id)) {
          out.set(t.id, t);
          added++;
        }
      const last = data.at(-1);
      if (data.length < PAGE_SIZE || !last) return [...out.values()];
      if (byCreated) {
        // SMAX áp `after` lên last_message_at kể cả khi sắp theo ngày tạo → rớt khách mới đã nhắn tiếp.
        // Phân trang bằng cách lùi mốc cuối dateRange về created_at của dòng cuối (trùng biên đã bỏ ở trên).
        if (!added || !last.created_at) throw new Error(await te("smaxPaging"));
        end = last.created_at;
      } else {
        if (!last.last_message_at) return [...out.values()];
        after = last.last_message_at;
      }
    }
    throw new Error(await te("tooManyThreads"));
  }

  // Mỗi hội thoại có đúng 1 created_at / last_message_at → rơi vào đúng 1 lát ngày; các lát tải song song.
  const [start, end] = inboxDateRange(from, to).map(Date.parse);
  const slices: [string, string][] = [];
  for (let s = start; s <= end; s += SLICE_MS)
    slices.push([new Date(s).toISOString(), new Date(Math.min(s + SLICE_MS - 1, end)).toISOString()]);
  const out = new Map<string, InboxThread>();
  const keys: string[] = [];
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, slices.length) }, async () => {
      for (let s = slices.shift(); s; s = slices.shift()) {
        const slice = s;
        const key = JSON.stringify([slice, byCreated, tags, pages]);
        keys.push(key);
        for (const t of await memo(slicesCache, key, () => fetchSlice(...slice), fresh)) if (!out.has(t.id)) out.set(t.id, t);
      }
    }),
  );
  for (const key of keys) slicesCache.store.delete(key); // đủ cả khoảng rồi: threadsCache giữ, số không cũ thêm
  return [...out.values()];
}

// Khách nhắn IG rồi sang WA: 11/63 cặp đo được cách nhau > 7 ngày → nhìn lùi 30 ngày.
const IG_LOOKBACK_DAYS = 30;

/**
 * SĐT → hội thoại IG, để gộp khách IG chuyển sang nhắn WA (`byCustomer`).
 * Nguồn: hội thoại IG trong `loaded` + IG tạo trong 30 ngày trước `from`. Khách IG đã có tag chuyển đổi mà SMAX
 * không lưu số → đọc 20 tin gần nhất tìm số (best-effort: lỗi thì bỏ qua hội thoại đó).
 */
export async function fetchIgByPhone(from: string, loaded: Promise<InboxThread[]>[]): Promise<IgByPhone> {
  const lists = await Promise.all([igLookback(from), ...loaded]);
  const ig = [...new Map(lists.flat().filter((t) => t.platform === "instagram").map((t) => [t.id, t])).values()];
  const missing = ig.filter(
    (t) =>
      t.page_pid &&
      t.tid &&
      !t.scanned_phones &&
      !igPhones(t).length &&
      POTENTIAL_ALIASES.some((a) => t.tag_aliases?.includes(a)),
  );
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, missing.length) }, async () => {
      for (let t = missing.shift(); t; t = missing.shift()) t.scanned_phones = await scanPhones(t.page_pid!, t.tid!);
    }),
  );
  return igPhoneIndex(ig);
}

/**
 * Như `fetchIgByPhone` nhưng nhẹ: IG trong `loaded` + 1 lượt IG mà SMAX biết SĐT, thay cho IG 30 ngày trước + đọc tin nhắn
 * (43 lượt gọi). Đo tuần 19–25/12/2026: lệch 5 trên 1829 khách mới.
 */
async function lightIgByPhone(loaded: Promise<InboxThread[]>): Promise<IgByPhone> {
  // Lượt IG lỗi hoặc treo thì chỉ đếm dư vài khách nhắn cả IG lẫn WA → có hội thoại rồi chỉ chờ thêm IG_GRACE.
  const igP = igWithPhone().catch(() => []);
  const threads = await loaded;
  const ig = await Promise.race([igP, new Promise<InboxThread[]>((r) => setTimeout(r, IG_GRACE, []))]);
  return igPhoneIndex([...threads, ...ig]);
}

/** Báo cáo SMAX: khách mới / khách cũ theo kênh và nhân viên. */
export async function fetchInboxReport(from: string, to: string, fresh = false): Promise<InboxReport> {
  // 1 lượt tải theo tin nhắn; khách mới lọc từ đó theo ngày tạo (`createdIn`).
  const activeP = fetchInboxThreads(from, untilToday(to), {}, fresh);
  // Khách IG chuyển sang WA → gộp theo SĐT (1 người, kênh = bên nhắn trước).
  const [active, igByPhone] = await Promise.all([activeP, lightIgByPhone(activeP)]);
  return buildInboxReport(createdIn(active, from, to), active, from, to, igByPhone);
}

/** Thời gian trả lời khách mới; dùng chung lượt tải (cache) với `fetchInboxReport`. */
export async function fetchReplyStats(from: string, to: string, alias?: string): Promise<ReplyStats> {
  return replyStats(createdIn(await fetchInboxThreads(from, untilToday(to)), from, to), from, alias);
}

// ponytail: cache trong bộ nhớ tiến trình server (lib/ttl-cache.ts). Dữ liệu quá khứ ít đổi (IG tạo trước kỳ, SĐT tìm trong tin) → 30 phút.
const CACHE_TTL = 30 * 60_000;

const lookbackCache = ttlCache<InboxThread[]>(CACHE_TTL);
/** IG tạo trong 30 ngày trước `from` (Marketing). */
const igLookback = (from: string) =>
  memo(lookbackCache, from, () =>
    loadInboxThreads(addDays(from, -IG_LOOKBACK_DAYS), addDays(from, -1), { byCreated: true, pages: [IG_PAGE] }),
  );

const scanCache = ttlCache<string[]>(CACHE_TTL);
/** SĐT khách gõ trong 20 tin gần nhất (best-effort: lỗi → không có số). */
const scanPhones = (page: string, tid: string) =>
  memo(scanCache, `${page}/${tid}`, async () => {
    const msgs = await fetchMessagesByRef({ page, tid }, 20).catch(() => []);
    return findPhones(msgs.filter((m) => !m.out).map((m) => m.text).join("\n"));
  });

const IG_PHONE_DAYS = 60;
const igPhoneCache = ttlCache<InboxThread[]>(10 * 60_000);
/** Hội thoại IG mà SMAX biết SĐT khách, có tin trong 60 ngày. 1 lượt gọi (đo 2026-12-22: 298 hội thoại / 60 ngày). */
const igWithPhone = () => memo(igPhoneCache, "", async () => {
  const token = process.env.SMAX_TOKEN ?? "";
  if (!token) throw new Error(await te("missingSmaxToken"));
  const now = Date.now();
  const res = await post(JSON.stringify({
    page_pids: [IG_PAGE], phone: true, group_id: null, keyword: null, tags: [], tags_to_exclude: [], sort: "desc",
    sort_by_created_at: false, types: [], dateRange: [new Date(now - IG_PHONE_DAYS * SLICE_MS).toISOString(), new Date(now).toISOString()],
    post_ids: null, ad_ids: [], users: [], limit: PAGE_SIZE, after: "", before: "",
  }), token);
  const json = (await res.json().catch(() => null)) as ThreadsRes | null;
  if (!res.ok || !Array.isArray(json?.data))
    throw new Error(res.status === 401 ? await te("badSmaxToken") : (json?.message ?? `SMAX API ${res.status}`));
  return json.data;
});

/**
 * Mọi hội thoại CÓ THỂ có của 1 SĐT: từng số WA Lavian (mã hội thoại WA = SĐT khách; chưa nhắn số đó → SMAX trả 404) + IG có lưu SĐT này.
 * Không dùng ô tìm `keyword` của SMAX: tìm theo SĐT bỏ sót phần lớn hội thoại (đo 2026-12-22: 46/55 khách).
 */
export async function threadRefsByPhone(phone: string): Promise<ThreadRef[]> {
  const p = normPhone(phone);
  if (p.length < 10) return [];
  const ig = (await igWithPhone()).filter((t) => t.tid && igPhones(t).includes(p));
  return [...WA_PAGES.map((page) => ({ page, tid: `waw${p}@s.whatsapp.net` })), ...ig.map((t) => ({ page: IG_PAGE, tid: t.tid! }))];
}
