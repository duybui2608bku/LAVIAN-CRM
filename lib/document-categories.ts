import type { JSONContent } from "@tiptap/react";

/**
 * Danh mục tài liệu — cố định trong code (khớp check `documents_category_check` trong DB).
 * Nhãn: i18n `documents.cat_<value>`. Màu: preset Tag của antd.
 * Thêm danh mục = thêm 1 dòng ở đây + sửa check DB + nhãn i18n.
 */
export const DOCUMENT_CATEGORIES = [
  { value: "regulation", color: "red" },
  { value: "charter", color: "volcano" },
  { value: "training", color: "blue" },
  { value: "process", color: "cyan" },
  { value: "form", color: "green" },
  { value: "announcement", color: "gold" },
  { value: "other", color: "default" },
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number]["value"];

export const isDocumentCategory = (v: unknown): v is DocumentCategory =>
  DOCUMENT_CATEGORIES.some((c) => c.value === v);

export const categoryColor = (v: string) => DOCUMENT_CATEGORIES.find((c) => c.value === v)?.color ?? "default";

/** Tầng bộ phận của cây tài liệu: leader gộp vào nhóm gốc (Sales Leader → Sales); "all" = không giới hạn bộ phận. */
export const DOCUMENT_TEAMS = ["all", "telesales", "sales", "technician", "customer_care"] as const;
export const teamsOf = (d: { departments: readonly string[] }): string[] =>
  d.departments.length ? [...new Set(d.departments.map((x) => x.replace(/_leader$/, "")))] : ["all"];

/** Tài liệu đứng đầu cây (danh mục › bộ phận › tên) — `docs` đã sắp theo tên. */
export function firstInTree<T extends { category: string; departments: readonly string[] }>(docs: readonly T[]) {
  for (const { value } of DOCUMENT_CATEGORIES)
    for (const team of DOCUMENT_TEAMS) {
      const d = docs.find((x) => x.category === value && teamsOf(x).includes(team));
      if (d) return d;
    }
  return undefined;
}

type Translatable = {
  title: string;
  content?: JSONContent | null;
  video_path: string | null;
  title_en?: string | null;
  title_id?: string | null;
  content_en?: JSONContent | null;
  content_id?: JSONContent | null;
};

/**
 * Tiêu đề / nội dung theo ngôn ngữ đang chọn; thiếu bản dịch → bản tiếng Việt (cột gốc).
 * Tài liệu có video giữ 1 ngôn ngữ (lời đọc video chỉ 1 thứ tiếng) → luôn bản gốc.
 */
export function localizeDoc<T extends Translatable>(d: T, locale: string): T {
  if (d.video_path || (locale !== "en" && locale !== "id")) return d;
  return {
    ...d,
    title: d[`title_${locale}`]?.trim() || d.title,
    ...("content" in d && { content: d[`content_${locale}`] ?? d.content }),
  };
}
