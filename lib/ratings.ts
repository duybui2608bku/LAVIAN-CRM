import { z } from "zod";

/** Đánh giá của khách (openspec `customer-ratings`): 3 mục cố định, mỗi mục 1–5 sao + góp ý không bắt buộc. */
export const RATING_PARTS = ["sales", "master", "place"] as const;
export type RatingPart = (typeof RATING_PARTS)[number];

export const COMMENT_MAX = 500;
/** Từ mức này trở xuống là đánh giá thấp (tô đỏ ở trang quản trị). */
export const LOW_STARS = 2;
/** Từ mức này trở lên là tốt; ở giữa là trung tính (chủ dự án chốt 30/12/2026). */
export const GOOD_STARS = 4;
export const starLevel = (stars: number) => (stars >= GOOD_STARS ? "good" : stars > LOW_STARS ? "neutral" : "bad");

/** Đếm đánh giá theo mức; lượt chấm nhiều mục thì truyền điểm trung bình các mục. */
export function countLevels(stars: readonly number[]) {
  const n = { total: stars.length, good: 0, neutral: 0, bad: 0 };
  for (const s of stars) n[starLevel(s)]++;
  return n;
}

const stars = z.number().int().min(1).max(5);
const comment = z.string().trim().max(COMMENT_MAX);
export const ratingSchema = z.object({
  sales_id: z.uuid(), sales_stars: stars, sales_comment: comment,
  master_id: z.uuid(), master_stars: stars, master_comment: comment,
  place_stars: stars, place_comment: comment,
});
export type RatingInput = z.infer<typeof ratingSchema>;

export type Rating = Omit<RatingInput, "sales_id" | "master_id"> & {
  id: string;
  created_at: string;
  sales_id: string | null; // null = tài khoản nhân viên đã bị xoá
  master_id: string | null;
  locale: string;
  device: string;
  /** Lịch của link riêng; null = gửi từ link chung (ẩn danh). */
  visit: { customer: { full_name: string; phone: string | null } | null } | null;
};

/** Người khách chọn được ở /review. */
export type RatingStaff = { id: string; name: string; avatar_url: string | null };

/** Lịch của link riêng `/review?visit=`; null = lịch chưa gán người đó, khách tự chọn. */
export type ReviewVisit = { id: string; sales: RatingStaff | null; master: RatingStaff | null; rated: boolean };

/** Tên hiện cho khách: bỏ đuôi "KTV" (viết tắt nội bộ). */
export const publicName = (userName: string) => userName.replace(/\s+KTV$/i, "").trim();

export type Missing = "person" | "stars";
/** Mục nào còn thiếu gì; rỗng = gửi được. Thiếu người báo trước thiếu sao. */
export function missingParts(v: RatingInput): Partial<Record<RatingPart, Missing>> {
  const out: Partial<Record<RatingPart, Missing>> = {};
  for (const p of RATING_PARTS) {
    if (p !== "place" && !v[`${p}_id`]) out[p] = "person";
    else if (!v[`${p}_stars`]) out[p] = "stars";
  }
  return out;
}

/** Điểm trung bình 1 mục; null = chưa có lượt nào. */
export const averageStars = (rows: readonly Pick<Rating, `${RatingPart}_stars`>[], part: RatingPart): number | null =>
  rows.length ? rows.reduce((sum, r) => sum + r[`${part}_stars`], 0) / rows.length : null;
