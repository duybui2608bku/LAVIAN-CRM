/**
 * Tra ad_id khách WhatsApp qua Pancake (SMAX không trả ad_id cho WA) — CHỈ server (env `PANCAKE_JWT` = cookie `jwt`
 * của tài khoản Pancake, hạn ~90 ngày). Kết quả lưu bảng `pancake_ad_lookups`: có ad_id → dùng mãi; không có → cũng
 * dùng mãi, trừ khi lần tra rơi vào 6 giờ đầu khách xuất hiện (Pancake có thể chưa đồng bộ kịp) → tra lại, cách ≥ 30 phút.
 * Khách bấm QC lúc mở hội thoại nên "không có" sau đó không đổi.
 *
 * Giới hạn Pancake (đo 2026-12-09): tìm kiếm + danh sách ~3 lượt/giây MỖI page (nhanh hơn → 429); đọc chi tiết hội
 * thoại thoáng (8 luồng không 429). Nên:
 * - ít khách chưa tra → tìm từng SĐT (search → chi tiết);
 * - nhiều → tải danh sách hội thoại "từ quảng cáo" có tin từ đầu kỳ (40/lượt, offset `current_count`), chỉ đọc chi tiết
 *   khách cần tra có trong danh sách; khách không có trong danh sách = không bấm QC.
 */
import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { te } from "@/lib/errors/translate";

/** Số WA (`628…`) đã nối Pancake → page Pancake. Nối thêm số → thêm 1 dòng (page id: GET /api/v1/pages). */
export const PANCAKE_PAGES: Record<string, string> = {
  "6281918453455": "waba_1279140818617686",
  "6281188031791": "waba_1290032330852779",
};

const API = "https://pancake.vn/api/v1/pages";
const SEARCH_MAX = 12; // ≤ số này khách chưa tra/page → tìm từng SĐT (~0,7 s/khách), nhiều hơn → tải danh sách
const LIST_GAP_MS = 350; // nghỉ giữa 2 lượt tìm kiếm / danh sách của 1 page
const DETAIL_CONCURRENCY = 8;
const RETRIES = 4;
const SYNC_LAG_MS = 6 * 3_600_000; // trong khoảng này sau khi khách xuất hiện, "không có QC" chưa chắc
const RECHECK_GAP_MS = 30 * 60_000;
const AD_FILTER = encodeURIComponent(JSON.stringify({ source: ["ads"], condition: "AND", type: "filter" }));

type Lookup = { page_id: string; phone: string; ad_id: string | null; clicked_at: string | null; checked_at: string };
type Conversation = { id: string; customers?: { id: string }[] };
type PancakeRes = {
  success?: boolean;
  error_code?: number;
  conversations?: Conversation[];
  customers?: { ad_clicks?: { ad_id?: string; inserted_at?: string }[] | null }[];
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Gọi Pancake, chờ rồi thử lại khi 429 / rớt mạng / 5xx. Token hỏng / quá 15 giây không trả lời → throw (dừng cả lượt); lỗi khác → null. */
async function call(url: string, body?: URLSearchParams): Promise<PancakeRes | null> {
  for (let attempt = 1; attempt <= RETRIES; attempt++) {
    const res = await fetch(url, { method: body ? "POST" : "GET", body, cache: "no-store", signal: AbortSignal.timeout(15_000) })
      .catch((e: Error) => (e.name === "TimeoutError" ? Promise.reject(e) : null));
    const json = res && res.status !== 429 ? ((await res.json().catch(() => null)) as PancakeRes | null) : null;
    if (json?.error_code === 103) throw new Error(await te("badPancakeJwt"));
    if (json?.success) return json;
    if (res && res.status !== 429 && res.status < 500) return null;
    await sleep(1500 * attempt);
  }
  return null;
}

/** Lần bấm QC gần nhất trong hội thoại; null = không bấm QC; undefined = lỗi tạm thời. */
async function adClick(page: string, conv: Conversation, token: string) {
  const customer = conv.customers?.[0]?.id;
  if (!customer) return null;
  const detail = await call(`${API}/${page}/conversations/${conv.id}/messages?customer_id=${customer}&is_new_api=true&${token}`);
  if (!detail) return undefined;
  const clicks = (detail.customers ?? []).flatMap((c) => c.ad_clicks ?? []).filter((c) => c.ad_id);
  const last = clicks.sort((a, b) => (b.inserted_at ?? "").localeCompare(a.inserted_at ?? ""))[0];
  return last ? { ad_id: last.ad_id!, clicked_at: last.inserted_at ? `${last.inserted_at}Z` : null } : null;
}

/** Hội thoại của các SĐT trên page (null = không có trên Pancake / không bấm QC), undefined = lỗi tạm thời. */
async function findConversations(page: string, phones: string[], since: number, token: string) {
  const out = new Map<string, Conversation | null | undefined>();
  if (phones.length <= SEARCH_MAX) {
    for (const phone of phones) {
      const res = await call(`${API}/${page}/conversations/search?q=${phone}&${token}`);
      out.set(phone, res ? (res.conversations?.find((c) => c.id === `${page}_${phone}`) ?? null) : undefined);
      await sleep(LIST_GAP_MS);
    }
    return out;
  }
  const wanted = new Set(phones);
  const type = `DATE:${Math.floor(since / 1000)} - ${Math.floor(Date.now() / 1000)}`;
  for (let offset = 0; ; ) {
    const res = await call(
      `${API}/${page}/conversations?ad_id=${AD_FILTER}&mode=AND&tags=%22ALL%22&except_tags=[]&current_count=${offset}&${token}`,
      new URLSearchParams({ type }),
    );
    if (!res) {
      for (const p of phones) if (!out.has(p)) out.set(p, undefined); // danh sách đứt giữa chừng → chưa kết luận
      return out;
    }
    const convs = res.conversations ?? [];
    for (const c of convs) {
      const phone = c.id.slice(page.length + 1);
      if (wanted.has(phone)) out.set(phone, c);
    }
    if (!convs.length) break;
    offset += convs.length;
    await sleep(LIST_GAP_MS);
  }
  for (const p of phones) if (!out.has(p)) out.set(p, null);
  return out;
}

/**
 * SĐT → ad_id (lần bấm QC gần nhất) của khách WA nhắn vào số đã nối Pancake; `since` (ms) = đầu kỳ báo cáo — khách cần
 * tra đều có tin nhắn từ lúc này. Khách số chưa nối bị bỏ qua. Cache DB lỗi (vd chưa chạy migration) → vẫn tra trực tiếp.
 */
export async function fetchWaAdIds(
  leads: { wa: string; phone: string; seen: number }[],
  since: number,
): Promise<Map<string, string>> {
  const jwt = process.env.PANCAKE_JWT;
  if (!jwt) throw new Error(await te("missingPancakeJwt"));
  const token = `access_token=${encodeURIComponent(jwt)}`;
  const byPage = new Map<string, Set<string>>();
  const seen = new Map<string, number>();
  for (const lead of leads) {
    const page = PANCAKE_PAGES[lead.wa];
    if (!page) continue;
    byPage.set(page, (byPage.get(page) ?? new Set()).add(lead.phone));
    seen.set(`${page}|${lead.phone}`, lead.seen);
  }
  const out = new Map<string, string>();
  if (!byPage.size) return out;

  const db = createAdminClient();
  const cached = new Map<string, Lookup>();
  const phones = [...new Set([...byPage.values()].flatMap((s) => [...s]))];
  for (let i = 0; i < phones.length; i += 300) {
    const { data, error } = await db.from("pancake_ad_lookups").select("*").in("phone", phones.slice(i, i + 300));
    if (error) {
      console.error("[pancake] đọc cache:", error.message);
      break;
    }
    for (const row of data as Lookup[]) cached.set(`${row.page_id}|${row.phone}`, row);
  }

  const fresh: Lookup[] = [];
  const now = Date.now();
  // Mỗi page 1 luồng tìm/danh sách (giới hạn tính theo page), đọc chi tiết song song.
  await Promise.all(
    [...byPage].map(async ([page, set]) => {
      const todo = [...set].filter((phone) => {
        const row = cached.get(`${page}|${phone}`);
        const checked = row ? Date.parse(row.checked_at) : NaN;
        const early = checked < (seen.get(`${page}|${phone}`) ?? NaN) + SYNC_LAG_MS;
        return !row || (!row.ad_id && early && now - checked > RECHECK_GAP_MS);
      });
      if (!todo.length) return;
      const found = await findConversations(page, todo, since, token);
      const queue = [...found];
      await Promise.all(
        Array.from({ length: Math.min(DETAIL_CONCURRENCY, queue.length) }, async () => {
          for (let item = queue.shift(); item; item = queue.shift()) {
            const [phone, conv] = item;
            const hit = conv === undefined ? undefined : conv && (await adClick(page, conv, token));
            if (hit === undefined) continue; // lỗi tạm thời → lần sau tra lại
            const row = { page_id: page, phone, ad_id: hit?.ad_id ?? null, clicked_at: hit?.clicked_at ?? null, checked_at: new Date().toISOString() };
            cached.set(`${page}|${phone}`, row);
            fresh.push(row);
          }
        }),
      );
    }),
  );
  if (fresh.length) {
    const { error } = await db.from("pancake_ad_lookups").upsert(fresh);
    if (error) console.error("[pancake] ghi cache:", error.message);
  }

  for (const [page, set] of byPage)
    for (const phone of set) {
      const ad = cached.get(`${page}|${phone}`)?.ad_id;
      if (ad) out.set(phone, ad);
    }
  return out;
}
