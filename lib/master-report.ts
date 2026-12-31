/**
 * Báo cáo Master (/tour/report, openspec `department-reports`) — hàm thuần, có test.
 * Ngày là `YYYY-MM-DD` theo UTC+7, kỳ = [from, to]. Hoá đơn / Công theo lib/tours.ts nên khớp trang Tour.
 *  - Tour đã làm = tour thật có Master, ngày tour trong kỳ và không quá hôm nay (gồm tour chưa xác nhận).
 *  - Hoá đơn     = giá trọn gói, chỉ ở tour thật đầu tiên của dòng dịch vụ (kể cả khi tour đầu thuộc kỳ khác / chưa ai nhận).
 *  - Số hoá đơn  = tour có ghi hoá đơn (> 0).
 *  - Đánh giá    = sao mục Master ở link đánh giá, theo ngày gửi; mỗi khách tính 1 lần cho mỗi Master, lấy lần mới nhất trong kỳ.
 *  - Bán thêm    = dịch vụ chính Master thêm vào thẻ trong kỳ (Báo cáo Sales tính mọi dịch vụ bán thêm cho Sales của thẻ).
 */
import { addDays } from "./date-presets.ts";
import { vnDay } from "./kpi.ts";
import { starLevel } from "./ratings.ts";
import { firstTourIds, SERVICE_DETAILS, tourBill, tourCommission, type ServiceDetail } from "./tours.ts";

export type MasterPerson = { id: string; user_name: string | null; avatar_url: string | null };

export type MasterTour = {
  id: string;
  tour_date: string;
  created_at: string;
  technician_id: string | null;
  customer_id: string;
  card_item_id: string | null;
  service_detail: ServiceDetail;
  confirmed_at: string | null;
  bill_amount: number | null;
};

export type MasterUpsale = { created_by: string | null; price: number; created_at: string };

/** `customer_id` null = gửi qua link chung, không biết khách nào → mỗi lượt là 1 khách. */
export type MasterRating = { id: string; master_id: string | null; master_stars: number; created_at: string; customer_id: string | null };

/** Một đánh giá để xem chi tiết; `customer` null = gửi qua link chung. */
export type MasterReview = {
  id: string; master_id: string; master_stars: number; master_comment: string; created_at: string;
  customer: { full_name: string; phone: string | null } | null;
};

export type MasterStats = {
  tours: number;
  customers: number;
  kinds: Record<ServiceDetail, number>;
  bill: number;
  bills: number;
  commission: number;
  upsale: number;
  upsales: number;
  unconfirmed: number;
  ratings: { good: number; neutral: number; bad: number; total: number };
};
export type MasterRow = MasterStats & { id: string; name: string | null; avatar_url: string | null };

export type MasterReportData = {
  cur: MasterStats;
  prev: MasterStats;
  days: { date: string; tours: number; fresh: number }[];
  masters: MasterRow[];
  /** Từng đánh giá đã đếm trong kỳ, mới nhất trước. Chỉ trả cho quản trị viên. */
  reviews?: MasterReview[];
};

/** Đánh giá được đếm trong [from, to]: mỗi khách 1 lần cho mỗi Master, lấy lần mới nhất. */
export function countedRatings<T extends MasterRating>(ratings: readonly T[], from: string, to: string): T[] {
  const latest = new Map<string, T>();
  for (const r of [...ratings].sort((x, y) => x.created_at.localeCompare(y.created_at))) {
    const day = vnDay(r.created_at);
    if (r.master_id && day >= from && day <= to) latest.set(r.customer_id ? `${r.master_id}|${r.customer_id}` : r.id, r);
  }
  return [...latest.values()];
}

export function buildMasterReport(input: {
  from: string;
  to: string;
  prev: { from: string; to: string };
  today: string;
  /** Mọi tour thật chưa xoá tới cuối kỳ (cần tour cũ để biết tour nào ghi hoá đơn). */
  tours: readonly MasterTour[];
  /** Dịch vụ bán thêm còn hiệu lực trong 2 kỳ, của mọi người. */
  upsells: readonly MasterUpsale[];
  /** Đánh giá có Master trong 2 kỳ. */
  ratings: readonly MasterRating[];
  /** `master`: đang làm Master → luôn có dòng dù kỳ này chưa có tour. */
  staff: readonly (MasterPerson & { master: boolean })[];
}): MasterReportData {
  const { from, to, today } = input;
  const first = firstTourIds([...input.tours]);
  const done = input.tours.filter((t) => t.technician_id && t.tour_date <= today);
  const working = new Set(input.staff.filter((p) => p.master).map((p) => p.id));
  const masters = new Set([...working, ...done.map((t) => t.technician_id!)]);
  const upsells = input.upsells.filter((u) => u.created_by && masters.has(u.created_by));

  const ratings = input.ratings.filter((r) => r.master_id);
  const rated = new Set(ratings.map((r) => r.master_id!));

  const statsOf = (a: string, b: string, id?: string): MasterStats => {
    const within = (day: string) => day >= a && day <= b;
    const s: MasterStats = {
      tours: 0, customers: 0, kinds: Object.fromEntries(SERVICE_DETAILS.map((k) => [k, 0])) as MasterStats["kinds"],
      bill: 0, bills: 0, commission: 0, upsale: 0, upsales: 0, unconfirmed: 0,
      ratings: { good: 0, neutral: 0, bad: 0, total: 0 },
    };
    const customers = new Set<string>();
    for (const t of done) {
      if (!within(t.tour_date) || (id && t.technician_id !== id)) continue;
      s.tours++;
      s.kinds[t.service_detail]++;
      const bill = tourBill({ bill_amount: t.bill_amount, billed: !t.card_item_id || first.has(t.id) }) ?? 0;
      s.bill += bill;
      if (bill) s.bills++;
      s.commission += tourCommission(t);
      if (!t.confirmed_at) s.unconfirmed++;
      customers.add(t.customer_id);
    }
    for (const u of upsells) {
      if (!within(vnDay(u.created_at)) || (id && u.created_by !== id)) continue;
      s.upsale += u.price;
      s.upsales++;
    }
    for (const r of countedRatings(ratings, a, b)) {
      if (id && r.master_id !== id) continue;
      s.ratings.total++;
      s.ratings[starLevel(r.master_stars)]++;
    }
    return { ...s, customers: customers.size };
  };

  const days = new Map<string, MasterReportData["days"][number]>();
  for (let d = from; d <= to; d = addDays(d, 1)) days.set(d, { date: d, tours: 0, fresh: 0 });
  for (const t of done) {
    const day = days.get(t.tour_date);
    if (!day) continue;
    day.tours++;
    if (t.service_detail === "new") day.fresh++;
  }

  return {
    cur: statsOf(from, to),
    prev: statsOf(input.prev.from, input.prev.to),
    days: [...days.values()],
    masters: input.staff.filter((p) => masters.has(p.id) || rated.has(p.id))
      .map((p) => ({ id: p.id, name: p.user_name, avatar_url: p.avatar_url, ...statsOf(from, to, p.id) }))
      .filter((r) => working.has(r.id) || r.tours || r.upsales || r.ratings.total)
      .sort((x, y) => y.tours - x.tours || y.commission - x.commission),
  };
}
