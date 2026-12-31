/**
 * Báo cáo Inbox SMAX (+ báo cáo Follow up ở cuối file) — hiệu suất KHÁCH MỚI theo kênh (WA/IG) và nhân viên (tag tên):
 * - hội thoại mới = tạo trong khoảng ngày; trạng thái Potential / Follow up / Pending 24h / Spam đếm trên tập này;
 * - Booking lấy riêng = hội thoại được GẮN tag booking trong khoảng (theo `customer.tags[].time`, gồm cả khách cũ);
 *   đã gắn từ trước mà trong khoảng chỉ nhắn lại thì không tính. Khách đến (tag purchase) cũng theo lúc gắn tag;
 * - Re-engaged = khách cũ có tin nhắn hoặc được gắn Booking/Purchase trong khoảng (cùng định nghĩa "số bào" Follow up).
 * Tag là trạng thái HIỆN TẠI của hội thoại (SMAX không lưu lịch sử tag theo ngày).
 */
export const INBOX_CHANNELS = ["wa", "ig"] as const;
export type InboxChannel = (typeof INBOX_CHANNELS)[number];
const CHANNEL_OF: Record<string, InboxChannel> = { whatsappweb: "wa", instagram: "ig" };

export const INBOX_STATUSES = ["booking", "potential", "followUp", "pending", "spam"] as const;
export type InboxStatus = (typeof INBOX_STATUSES)[number];
export const BOOKING_ALIASES = ["booking", "bookings-deposit"];
// Thứ tự = ưu tiên khi 1 hội thoại lỡ gắn nhiều trạng thái.
const STATUS_ALIASES: [InboxStatus, string[]][] = [
  ["booking", BOOKING_ALIASES],
  ["potential", ["potential"]],
  ["followUp", ["follow-up"]],
  ["pending", ["no-reply"]],
  ["spam", ["spam"]],
];
const DEPOSIT_ALIAS = "bookings-deposit";

// ponytail: nhân viên = tag SMAX hardcode; đổi người thì sửa danh sách này.
export const INBOX_STAFF = [
  { alias: "bulan", name: "Bulan" },
  { alias: "ratih", name: "Ratih" },
  { alias: "sabil", name: "Sabil" },
  { alias: "angel", name: "Angel" },
  { alias: "zila", name: "Zila" },
  { alias: "tiara-kania", name: "Tiara Kania" },
  // Tag SMAX có từ 08–09/12/2026.
  { alias: "ica", name: "Ica" },
  { alias: "ken", name: "Ken" },
  { alias: "nanda", name: "Nanda" },
  { alias: "caca", name: "Caca" },
] as const;
export const UNASSIGNED = "__none";

/** Ghép tag tên SMAX với tài khoản CRM theo tên (không phân biệt hoa thường; "Tiara Kania" ↔ "Tiara"). */
export function staffAvatars(profiles: { user_name: string | null; avatar_url: string | null }[]): Record<string, string | null> {
  const byName = new Map(profiles.map((p) => [(p.user_name ?? "").trim().toLowerCase(), p.avatar_url]));
  return Object.fromEntries(
    INBOX_STAFF.map((s) => [s.alias, byName.get(s.name.toLowerCase()) ?? byName.get(s.name.split(" ")[0].toLowerCase()) ?? null]),
  );
}

/** Tag tên SMAX của tài khoản CRM (ghép theo tên như `staffAvatars`); không có → undefined. */
export function staffAlias(userName: string): string | undefined {
  const name = userName.trim().toLowerCase();
  return INBOX_STAFF.find((s) => [s.name.toLowerCase(), s.name.split(" ")[0].toLowerCase()].includes(name))?.alias;
}

export type InboxThread = {
  id: string;
  platform?: string;
  tag_aliases?: string[];
  last_message_at?: string;
  /** Lúc khách nhắn lần đầu (dùng cho trang Follow up). */
  created_at?: string;
  /** Lúc Lavian trả lời lần đầu; chưa trả lời → không có. */
  replied_first?: string;
  /**
   * Khách của hội thoại. 1 khách IG có thể có 2 hội thoại (tin nhắn + bình luận) dùng CHUNG `tags` của khách.
   * `tags` kèm thời điểm gắn; `created_at` = lúc SMAX biết khách lần đầu.
   */
  customer?: {
    id?: string;
    created_at?: string;
    tags?: { alias?: string; time?: string }[];
    instagram?: { ad_id?: string };
    /** SĐT SMAX tự nhận khi khách gõ số (khách IG). */
    phone?: string;
    phones?: { value?: string }[];
    /** Khách WA: `id` = `<số>@s.whatsapp.net` (nhóm: `@g.us`). */
    whatsappweb?: { id?: string };
  };
  /** Trang nhận tin: `waw<số WA>` / `ig<id>`. */
  page_pid?: string;
  /** Mã hội thoại trong trang (để lấy tin nhắn). */
  tid?: string;
  /** Quảng cáo IG khách bấm gần nhất. */
  instagram?: { ad_id?: string };
  /** SĐT tìm thấy trong tin nhắn khách khi SMAX không tự lưu — server gắn thêm (`fetchIgByPhone`). */
  scanned_phones?: string[];
};

/** SĐT IG → hội thoại IG của khách đó (dùng gộp khách IG chuyển sang nhắn WA). */
export type IgByPhone = Map<string, InboxThread>;

/** SĐT chuẩn `62…`: chỉ giữ chữ số, `0…` → `62…`. */
export function normPhone(p: string | null | undefined): string {
  const d = String(p ?? "").replace(/\D/g, "");
  return d.startsWith("0") ? `62${d.slice(1)}` : d;
}

/** Số di động Indonesia trong đoạn chữ (`0812…`, `+62 812-…`, `62812…`), đã chuẩn hoá. */
export function findPhones(text: string): string[] {
  const nums = (text.match(/(?:\+?62|\b0)[\s.-]?8(?:[\s.-]?\d){7,11}/g) ?? []).map(normPhone);
  return [...new Set(nums.filter((n) => n.length >= 10 && n.length <= 14))];
}

/** Các SĐT của khách IG (SMAX lưu + tìm trong tin nhắn). */
export function igPhones(t: InboxThread): string[] {
  const raw = [t.customer?.phone, ...(t.customer?.phones ?? []).map((p) => p.value), ...(t.scanned_phones ?? [])];
  return [...new Set(raw.map(normPhone).filter((n) => n.length >= 10))];
}

/** Số WA của khách (nhóm → ""). */
function waPhone(t: InboxThread): string {
  const id = t.customer?.whatsappweb?.id ?? "";
  return id.endsWith("@s.whatsapp.net") ? normPhone(id.split("@")[0]) : "";
}

const seenOrInf = (t: InboxThread) => {
  const ms = firstSeen(t);
  return Number.isNaN(ms) ? Infinity : ms;
};

/** Chỉ mục SĐT → hội thoại IG; 1 số nhiều khách IG thì giữ khách xuất hiện sớm nhất. */
export function igPhoneIndex(threads: InboxThread[]): IgByPhone {
  const out: IgByPhone = new Map();
  for (const t of threads) {
    if (t.platform !== "instagram") continue;
    for (const p of igPhones(t)) {
      const prev = out.get(p);
      if (!prev || seenOrInf(t) < seenOrInf(prev)) out.set(p, t);
    }
  }
  return out;
}

/** Mốc ISO sớm nhất (`earliest`) / muộn nhất trong danh sách, bỏ giá trị không hợp lệ. */
function pickTime(xs: (string | undefined)[], earliest: boolean): string | undefined {
  let best: string | undefined;
  for (const x of xs) {
    const ms = Date.parse(x ?? "");
    if (Number.isNaN(ms)) continue;
    if (best === undefined || (earliest ? ms < Date.parse(best) : ms > Date.parse(best))) best = x;
  }
  return best;
}

/** Gộp hội thoại của 1 người (khác khách SMAX): gốc = phần xuất hiện trước (quyết định kênh), tag/thời gian gộp. */
function mergePerson(parts: InboxThread[]): InboxThread {
  if (parts.length === 1) return parts[0];
  const first = parts.reduce((a, b) => (seenOrInf(b) < seenOrInf(a) ? b : a));
  return {
    ...first,
    tag_aliases: [...new Set(parts.flatMap((p) => p.tag_aliases ?? []))],
    created_at: pickTime(parts.map((p) => p.created_at), true),
    last_message_at: pickTime(parts.map((p) => p.last_message_at), false),
    customer: {
      ...first.customer,
      created_at: pickTime(parts.map((p) => p.customer?.created_at), true),
      tags: parts.flatMap((p) => p.customer?.tags ?? []),
    },
  };
}

/**
 * Mỗi người 1 hội thoại:
 * - cùng khách SMAX → giữ hội thoại nhiều tag hơn (tin nhắn IG thay vì bình luận);
 * - khách WA trùng SĐT khách IG (`igByPhone`) → gộp thành 1 người, kênh = bên khách nhắn trước.
 *   Hội thoại IG nằm ngoài `threads` (vd tạo trước kỳ) vẫn được gộp vào để biết khách đã có từ trước.
 */
export function byCustomer(threads: InboxThread[], igByPhone: IgByPhone = new Map()): InboxThread[] {
  const keyOf = (t: InboxThread) => t.customer?.id ?? t.id;
  const reps = new Map<string, InboxThread>();
  for (const t of threads) {
    const prev = reps.get(keyOf(t));
    if (!prev || (t.tag_aliases?.length ?? 0) > (prev.tag_aliases?.length ?? 0)) reps.set(keyOf(t), t);
  }
  const people = new Map<string, InboxThread[]>();
  for (const [key, t] of reps) {
    const ig = t.platform === "whatsappweb" ? igByPhone.get(waPhone(t)) : undefined;
    const pk = ig ? keyOf(ig) : key;
    const parts = people.get(pk) ?? [];
    parts.push(t);
    if (ig && !reps.has(pk) && !parts.includes(ig)) parts.push(ig);
    people.set(pk, parts);
  }
  return [...people.values()].map(mergePerson);
}

/** Lần đầu khách xuất hiện (ms): sớm hơn giữa ngày tạo hội thoại và ngày tạo khách. */
export function firstSeen(t: InboxThread): number {
  const times = [t.created_at, t.customer?.created_at].map((s) => Date.parse(s ?? "")).filter((n) => !Number.isNaN(n));
  return times.length ? Math.min(...times) : NaN;
}

export type InboxCounts = Record<InboxStatus, number> & {
  /** Khách mới (lần đầu xuất hiện trong khoảng; 1 khách = 1 dù có nhiều hội thoại), kể cả chưa gắn trạng thái. */
  conversations: number;
  /** Có tag Bookings deposit (đã nằm trong booking). */
  deposit: number;
  /** Hội thoại mới chưa gắn trạng thái nào. */
  untagged: number;
  /** Booking của khách cũ (khách xuất hiện trước khoảng ngày) — đã nằm trong booking. */
  bookingOld: number;
  /** Khách cũ quay lại (nhắn tin / gắn Booking / gắn Purchase trong khoảng). */
  reEngaged: number;
  /** Khách đến = gắn tag purchase trong khoảng (mọi khách). */
  showUp: number;
  /** Khách đến ngay trong ngày đầu xuất hiện (cùng ngày WIB) — đã nằm trong showUp. */
  showUpSameDay: number;
  /** Khách đặt lịch trong khoảng và đã đến trong khoảng, từ ngày đặt trở đi (ngày WIB) — đã nằm trong booking. */
  bookingShowUp: number;
};
export type ChannelCounts = Record<InboxChannel, InboxCounts>;
/** Ngày WIB → khách mới, khách cũ của ngày đó (WA + IG); ngày không có khách thì không có khoá. Cộng các ngày = số cả kỳ. */
export type SmaxDays = Record<string, StaffSmax>;
export type InboxStaffRow = { alias: string; name: string; counts: ChannelCounts; days: SmaxDays };
export type InboxReport = { total: ChannelCounts; days: SmaxDays; staff: InboxStaffRow[] };

const emptyCounts = (): InboxCounts => ({
  booking: 0,
  potential: 0,
  followUp: 0,
  pending: 0,
  spam: 0,
  conversations: 0,
  deposit: 0,
  untagged: 0,
  bookingOld: 0,
  reEngaged: 0,
  showUp: 0,
  showUpSameDay: 0,
  bookingShowUp: 0,
});
const emptyChannels = (): ChannelCounts => ({ wa: emptyCounts(), ig: emptyCounts() });

/** Khách trên SMAX của 1 nhân viên: `data` = khách mới, `followUp` = khách cũ (2 cột Khách mới, Khách cũ của Báo cáo SMAX). */
export type StaffSmax = { data: number; followUp: number };

/** Tag tên → số khách WA + IG của nhân viên đó. */
export const staffData = (report: InboxReport): Record<string, StaffSmax> =>
  Object.fromEntries(
    report.staff.filter((s) => s.alias !== UNASSIGNED).map((s) => {
      const c = sumChannels(s.counts);
      return [s.alias, { data: c.conversations, followUp: c.reEngaged }];
    }),
  );

/** Tổng các trạng thái (dùng cho thanh phân bổ). */
export const statusTotal = (c: InboxCounts) => INBOX_STATUSES.reduce((n, s) => n + c[s], 0);
/** Khách mới đã thành tiềm năng = tag Tiềm năng hoặc đã Booking (trừ các trạng thái còn lại, nên không lẫn Booking của khách cũ). */
export const potentialOf = (c: InboxCounts) => c.conversations - c.followUp - c.pending - c.spam - c.untagged;
/** Cộng WA + IG. */
export const sumChannels = (c: ChannelCounts): InboxCounts => {
  const out = emptyCounts();
  for (const ch of INBOX_CHANNELS) for (const k of Object.keys(out) as (keyof InboxCounts)[]) out[k] += c[ch][k];
  return out;
};

/**
 * `created` = hội thoại tạo trong khoảng (khách mới), `active` = hội thoại có tin nhắn từ đầu khoảng đến nay.
 * `from`/`to` là ngày WIB `YYYY-MM-DD` — Booking / Khách đến chỉ tính khi lần gắn tag sớm nhất nằm trong khoảng.
 */
export function buildInboxReport(
  created: InboxThread[],
  active: InboxThread[],
  from: string,
  to: string,
  igByPhone?: IgByPhone,
): InboxReport {
  const [start, end] = inboxDateRange(from, to).map(Date.parse);
  const inRange = (ms: number) => ms >= start && ms <= end;
  const total = emptyChannels();
  const staff = new Map<string, ChannelCounts>(
    [...INBOX_STAFF.map((s) => s.alias), UNASSIGNED].map((a) => [a, emptyChannels()]),
  );
  const totalDays: SmaxDays = {};
  const staffDays = new Map<string, SmaxDays>([...staff.keys()].map((a) => [a, {}]));
  const addDay = (days: SmaxDays, key: keyof StaffSmax, ms: number) => {
    const day = wibDate(ms);
    if (day) (days[day] ??= { data: 0, followUp: 0 })[key]++;
  };

  // Cộng 1 khách vào tổng + từng nhân viên gắn tag (2 nhân viên → tính cho cả 2; tổng vẫn đếm 1 lần).
  // `onlyNew`: bỏ người xuất hiện trước kỳ (xét SAU khi gộp IG ↔ WA, vd khách IG cũ mở hội thoại WA mới).
  const tally = (threads: InboxThread[], add: (c: InboxCounts, tags: string[], t: InboxThread, days: SmaxDays) => void, onlyNew = false) => {
    for (const t of byCustomer(threads, igByPhone)) {
      if (onlyNew && firstSeen(t) < start) continue;
      const channel = CHANNEL_OF[t.platform ?? ""];
      if (!channel) continue;
      const tags = t.tag_aliases ?? [];
      const owners = INBOX_STAFF.filter((s) => tags.includes(s.alias)).map((s) => s.alias);
      add(total[channel], tags, t, totalDays);
      for (const o of owners.length ? owners : [UNASSIGNED]) add(staff.get(o)![channel], tags, t, staffDays.get(o)!);
    }
  };

  // Khách cũ mở hội thoại mới (vd bình luận IG) không phải khách mới.
  tally(
    created,
    (c, tags, t, days) => {
      c.conversations++;
      addDay(days, "data", firstSeen(t));
      const status = STATUS_ALIASES.find(([, aliases]) => aliases.some((a) => tags.includes(a)))?.[0];
      if (!status) c.untagged++;
      else if (status !== "booking") c[status]++; // Booking đếm từ `booked` (tránh đếm 2 lần)
    },
    true,
  );
  tally(active, (c, tags, t, days) => {
    const bookedAt = taggedAt(t, BOOKING_ALIASES);
    const showedAt = taggedAt(t, [SHOW_UP_ALIAS]);
    const showed = inRange(showedAt);
    // Khách cũ (xuất hiện trước kỳ) có nhắn / gắn Booking / gắn Purchase trong kỳ.
    // Theo ngày: mỗi khách cũ 1 ngày, là ngày của tin nhắn mới nhất (SMAX không lưu các ngày trước đó).
    const returnedAt = [Date.parse(t.last_message_at ?? ""), bookedAt, showedAt].find(inRange);
    if (firstSeen(t) < start && returnedAt != null) {
      c.reEngaged++;
      addDay(days, "followUp", returnedAt);
    }
    if (showed) {
      c.showUp++;
      if (wibDate(firstSeen(t)) === wibDate(showedAt)) c.showUpSameDay++;
    }
    if (!BOOKING_ALIASES.some((a) => tags.includes(a)) || !inRange(bookedAt)) return;
    c.booking++;
    if (tags.includes(DEPOSIT_ALIAS) && taggedAt(t, [DEPOSIT_ALIAS]) <= end) c.deposit++; // cọc sau kỳ → chưa tính
    if (firstSeen(t) < start) c.bookingOld++;
    if (showed && wibDate(showedAt) >= wibDate(bookedAt)) c.bookingShowUp++;
  });

  return {
    total,
    days: totalDays,
    staff: [
      ...INBOX_STAFF.map((s) => ({ alias: s.alias, name: s.name, counts: staff.get(s.alias)!, days: staffDays.get(s.alias)! })),
      { alias: UNASSIGNED, name: "", counts: staff.get(UNASSIGNED)!, days: staffDays.get(UNASSIGNED)! },
    ],
  };
}

/** Thời gian trả lời khách mới: `seconds` = trung vị (null = chưa trả lời ai), `count` = số khách đã được trả lời, `unanswered` = chưa trả lời lần nào. */
export type ReplyStats = { seconds: number | null; count: number; unanswered: number };

/**
 * Từ lúc khách mới nhắn tới câu trả lời đầu tiên, của khách mang tag `alias` (bỏ trống = mọi khách). `created` = hội thoại tạo trong kỳ.
 * Dùng trung vị: khách nhắn đêm chờ tới sáng kéo trung bình lên hơn 80 phút dù phần lớn được trả lời trong 1 phút (đo 23–27/12/2026).
 */
export function replyStats(created: InboxThread[], from: string, alias?: string): ReplyStats {
  const start = Date.parse(inboxDateRange(from, from)[0]);
  const mine = byCustomer(created)
    .filter((t) => CHANNEL_OF[t.platform ?? ""] && !(firstSeen(t) < start) && (!alias || t.tag_aliases?.includes(alias)));
  const waits = mine
    .map((t) => (Date.parse(t.replied_first ?? "") - Date.parse(t.created_at ?? "")) / 1000)
    .filter((s) => s >= 0)
    .sort((a, b) => a - b);
  const mid = waits.length >> 1;
  return { seconds: waits.length ? Math.round(waits.length % 2 ? waits[mid] : (waits[mid - 1] + waits[mid]) / 2) : null, count: waits.length,
    unanswered: mine.filter((t) => !t.replied_first).length };
}

/**
 * Hội thoại TẠO trong khoảng ngày WIB, lọc từ tập "có tin nhắn từ `from` tới nay" (tin nhắn cuối ≥ lúc tạo nên tập
 * tạo-trong-kỳ nằm trọn trong đó — đã đối chiếu SMAX thật) → không cần tải riêng lượt theo ngày tạo.
 */
export function createdIn(threads: InboxThread[], from: string, to: string): InboxThread[] {
  const [start, end] = inboxDateRange(from, to).map(Date.parse);
  return threads.filter((t) => {
    const ms = Date.parse(t.created_at ?? "");
    return ms >= start && ms <= end;
  });
}

/**
 * Tính theo lúc gắn tag: hội thoại gắn trong kỳ nhưng nhắn tiếp sau đó có last_message_at muộn hơn `to`
 * → lấy theo tin nhắn từ `from` tới hôm nay (WIB) rồi lọc theo thời điểm gắn.
 */
export function untilToday(to: string): string {
  const today = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  return today > to ? today : to;
}

/** Ngày WIB `YYYY-MM-DD` của mốc ms (NaN → ""). */
const wibDate = (ms: number) => (Number.isNaN(ms) ? "" : new Date(ms + 7 * 3_600_000).toISOString().slice(0, 10));

/** Khoảng ngày VN/WIB (UTC+7) `YYYY-MM-DD` → dateRange ISO của SMAX (00:00 WIB = 17:00 UTC hôm trước). */
export function inboxDateRange(from: string, to: string): [string, string] {
  const [y, m, d] = from.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, d) - 7 * 3_600_000);
  return [start.toISOString(), `${to}T16:59:59.999Z`];
}

// ---------------------------------------------------------------------------
const SHOW_UP_ALIAS = "purchase"; // "Pelanggan datang ke klinik dan melakukan pembayaran."

/** Lần gắn sớm nhất của 1 trong các tag (ms), không có → NaN. */
function taggedAt(t: InboxThread, aliases: string[]): number {
  const times = (t.customer?.tags ?? [])
    .filter((g) => g.alias && aliases.includes(g.alias) && g.time)
    .map((g) => Date.parse(g.time!));
  return times.length ? Math.min(...times) : NaN;
}

// ---------------------------------------------------------------------------
/** KH tiềm năng: khách có 1 trong các tag này (Phone/WA, Booking, Deposit, Purchase) — nhiều tag vẫn chỉ tính 1. */
export const POTENTIAL_ALIASES = ["phone", "booking", "bookings-deposit", "purchase"];

/** Phễu theo chiến dịch: KH tiềm năng ⊇ Đặt lịch, Đến cơ sở (cùng người, mỗi người tối đa 1 lần mỗi chỉ số). */
export const FUNNEL_KEYS = ["potential", "booking", "showUp"] as const;
export type FunnelKey = (typeof FUNNEL_KEYS)[number];
export type Funnel = Record<FunnelKey, number>;

export type PotentialCounts = {
  /** campaign_id FB → phễu khách IG (ad_id SMAX) + khách WA (ad_id Pancake, số đã nối). */
  byCampaign: Record<string, Funnel>;
  /** "WA-<4 số cuối>" → phễu khách nhắn vào số WA đó. */
  byWa: Record<string, Funnel>;
  /** Tổng WA + IG (kể cả không gán được chiến dịch). */
  total: Funnel;
  /** "WA-<4 số cuối>" → số KH tiềm năng của số đó tra được ad_id (Pancake). */
  waAdKnown: Record<string, number>;
};

type FunnelRange = { from?: string; to?: string; igByPhone?: IgByPhone };

/** Từng người (gộp như `byCustomer`) có vào phễu kỳ này, kèm đã đặt lịch / đã đến trong kỳ. */
function* funnelPeople(threads: InboxThread[], { from, to, igByPhone }: FunnelRange) {
  const [start, end] = from && to ? inboxDateRange(from, to).map(Date.parse) : [NaN, NaN];
  const inRange = (ms: number) => !from || !to || (ms >= start && ms <= end);
  for (const t of byCustomer(threads, igByPhone)) {
    if (!CHANNEL_OF[t.platform ?? ""]) continue;
    const tags = t.tag_aliases ?? [];
    const booked = BOOKING_ALIASES.some((a) => tags.includes(a)) && inRange(taggedAt(t, BOOKING_ALIASES));
    const showed = tags.includes(SHOW_UP_ALIAS) && inRange(taggedAt(t, [SHOW_UP_ALIAS]));
    if (booked || showed || (POTENTIAL_ALIASES.some((a) => tags.includes(a)) && inRange(firstSeen(t))))
      yield { t, booked, showed };
  }
}

const isWa = (t: InboxThread) => t.platform === "whatsappweb" && Boolean(t.page_pid?.startsWith("waw"));

/**
 * KH tiềm năng WA của kỳ (cùng cách tính `countPotential`) — để tra ad_id: số WA nhận tin (`628…`), SĐT khách,
 * `seen` = lúc khách xuất hiện (ms).
 */
export function waLeadPhones(threads: InboxThread[], range: FunnelRange = {}): { wa: string; phone: string; seen: number }[] {
  const out: { wa: string; phone: string; seen: number }[] = [];
  for (const { t } of funnelPeople(threads, range)) {
    const phone = waPhone(t);
    if (isWa(t) && phone) out.push({ wa: t.page_pid!.slice(3), phone, seen: firstSeen(t) });
  }
  return out;
}

const emptyFunnel = (): Funnel => ({ potential: 0, booking: 0, showUp: 0 });

/**
 * ad_id IG (hội thoại + khách) của những người CÓ THỂ vào phễu (có tag tiềm năng, cùng cách gộp như `countPotential`)
 * mà chưa có trong `adCampaign` — để tra riêng QC cũ không chạy trong kỳ.
 */
export function unmatchedIgAdIds(
  threads: InboxThread[],
  adCampaign: Map<string, string>,
  igByPhone?: IgByPhone,
): string[] {
  const ids = byCustomer(threads, igByPhone)
    .filter((t) => t.platform === "instagram" && POTENTIAL_ALIASES.some((a) => t.tag_aliases?.includes(a)))
    .flatMap((t) => [t.instagram?.ad_id, t.customer?.instagram?.ad_id])
    .filter((id): id is string => Boolean(id) && !adCampaign.has(id!));
  return [...new Set(ids)];
}

/**
 * `adCampaign`: ad_id → campaign_id (từ FB). Mỗi người tính tối đa 1 lần mỗi chỉ số (gộp IG ↔ WA theo `igByPhone`).
 * Có `from`/`to` (ngày WIB) — `threads` = hội thoại có tin nhắn từ `from` tới hôm nay:
 * - Đặt lịch / Đến cơ sở = tag booking (hoặc deposit) / purchase GẮN trong kỳ, mọi khách (giống Báo cáo SMAX).
 *   Có cả booking + purchase → 1 đặt lịch + 1 đến cơ sở.
 * - KH tiềm năng = khách mới của kỳ có tag tiềm năng, HOẶC khách đặt lịch / đến cơ sở trong kỳ (từ tiềm năng mới ra
 *   đặt lịch — không để tiềm năng < đặt lịch). 1 người = 1 KH tiềm năng (user chốt 2026-11-21).
 * - Khách WA: chiến dịch theo `waAdIds` (SĐT → ad_id lần bấm QC gần nhất, từ Pancake); vẫn cộng phễu theo số WA.
 * Không có khoảng ngày (test) → không xét thời gian.
 */
export function countPotential(
  threads: InboxThread[],
  adCampaign: Map<string, string>,
  { waAdIds = new Map(), ...range }: FunnelRange & { waAdIds?: Map<string, string> } = {},
): PotentialCounts {
  const out: PotentialCounts = { byCampaign: {}, byWa: {}, total: emptyFunnel(), waAdKnown: {} };
  for (const { t, booked, showed } of funnelPeople(threads, range)) {
    const add = (f: Funnel) => {
      f.potential++;
      if (booked) f.booking++;
      if (showed) f.showUp++;
    };
    add(out.total);
    let adIds: (string | undefined)[] = [];
    if (t.platform === "instagram") {
      // ad_id của hội thoại là lần bấm gần nhất; không khớp FB thì thử ad_id lưu ở khách.
      adIds = [t.instagram?.ad_id, t.customer?.instagram?.ad_id];
    } else if (isWa(t)) {
      const wa = `WA-${t.page_pid!.slice(-4)}`; // cùng quy ước lib/wa.ts
      add((out.byWa[wa] ??= emptyFunnel()));
      const ad = waAdIds.get(waPhone(t));
      if (ad) out.waAdKnown[wa] = (out.waAdKnown[wa] ?? 0) + 1;
      adIds = [ad];
    }
    const campaign = adIds.map((id) => id && adCampaign.get(id)).find(Boolean);
    if (campaign) add((out.byCampaign[campaign] ??= emptyFunnel()));
  }
  return out;
}
