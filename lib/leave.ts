// Tính toán đơn nghỉ phép (thuần, test được bằng node --test). Ngày dạng YYYY-MM-DD, tính theo UTC để không lệch múi giờ.

/** Người duyệt đơn nghỉ: admin hoặc Leader Telesales (Leader không tự duyệt đơn của mình — DB chặn). */
export const canReviewLeave = (p: { role?: string | null; department?: string | null } | null | undefined) =>
  p?.role === "admin" || p?.department === "telesales_leader";

type Span = { start_date: string; end_date: string; period: string };

const DAY = 86_400_000;
const toMs = (d: string) => Date.parse(`${d}T00:00:00Z`);
const toYmd = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const shiftDay = (d: string, n: number) => toYmd(toMs(d) + n * DAY);
const maxYmd = (a: string, b: string) => (a > b ? a : b);
const minYmd = (a: string, b: string) => (a < b ? a : b);

/** Số ngày nghỉ của đơn: nửa ngày = 0,5; còn lại đếm cả 2 đầu (gồm T7/CN). */
export function leaveDays(r: Span): number {
  return r.period === "full" ? Math.round((toMs(r.end_date) - toMs(r.start_date)) / DAY) + 1 : 0.5;
}

/** Đơn có ngày nào nằm trong [from, to] không. */
export const overlaps = (r: Span, from: string, to: string) => r.start_date <= to && r.end_date >= from;

/** Tổng ngày nghỉ rơi vào năm `year` (đơn vắt qua năm chỉ tính phần trong năm). */
export function daysInYear(rows: Span[], year: number): number {
  const from = `${year}-01-01`;
  const to = `${year}-12-31`;
  return rows
    .filter((r) => overlaps(r, from, to))
    .reduce((sum, r) => sum + leaveDays({ ...r, start_date: maxYmd(r.start_date, from), end_date: minYmd(r.end_date, to) }), 0);
}

/** Lưới lịch tháng `YYYY-MM`: các tuần (Thứ 2 → Chủ nhật) phủ trọn tháng, mỗi tuần 7 ngày. */
export function monthWeeks(month: string): string[][] {
  const first = `${month}-01`;
  const dow = (new Date(toMs(first)).getUTCDay() + 6) % 7; // 0 = Thứ 2
  const last = shiftDay(`${shiftDay(first, 31).slice(0, 7)}-01`, -1);
  const weeks: string[][] = [];
  for (let start = shiftDay(first, -dow); start <= last; start = shiftDay(start, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => shiftDay(start, i)));
  }
  return weeks;
}

export type Placed<T> = {
  item: T;
  lane: number;
  col: number; // 0..6
  span: number;
  /** Đơn bắt đầu trước / kết thúc sau tuần này (thanh không bo góc bên đó). */
  clipStart: boolean;
  clipEnd: boolean;
};

/**
 * Xếp đơn vào làn của 1 tuần (thanh nối liền các ngày): đơn bắt đầu sớm hơn / dài hơn xếp trước, mỗi đơn vào làn
 * thấp nhất còn trống từ cột bắt đầu.
 */
export function weekLanes<T extends Span>(items: T[], week: string[]): Placed<T>[] {
  const from = week[0];
  const to = week[6];
  const inWeek = items
    .filter((r) => overlaps(r, from, to))
    .sort((a, b) => a.start_date.localeCompare(b.start_date) || b.end_date.localeCompare(a.end_date));
  const laneEnd: number[] = []; // cột cuối đã dùng của mỗi làn
  return inWeek.map((item) => {
    const col = week.indexOf(maxYmd(item.start_date, from));
    const end = week.indexOf(minYmd(item.end_date, to));
    let lane = laneEnd.findIndex((e) => e < col);
    if (lane < 0) lane = laneEnd.length;
    laneEnd[lane] = end;
    return { item, lane, col, span: end - col + 1, clipStart: item.start_date < from, clipEnd: item.end_date > to };
  });
}
