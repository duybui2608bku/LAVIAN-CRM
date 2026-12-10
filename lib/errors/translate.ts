import { getTranslations } from "next-intl/server";

/**
 * Câu lỗi phía server theo ngôn ngữ người dùng đang chọn (`messages/{vi,en,id}.json` › `serverErrors`).
 * Chỉ gọi trong server action / route handler / Server Component (cần cookie ngôn ngữ của request).
 */
export async function te(key: string, values?: Record<string, string | number>): Promise<string> {
  return (await getTranslations("serverErrors"))(key, values);
}
