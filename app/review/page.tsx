import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ReviewForm } from "@/components/ratings/review-form";
import { getRatingStaff } from "@/lib/ratings-server";

// Trang công khai nhân viên gửi cho khách (openspec `customer-ratings`). Luôn tiếng Indonesia, trừ khi link có ?lang= (proxy.ts);
// luôn giao diện sáng (app/providers.tsx).

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("review");
  // Title + description hiện ở khung xem trước khi gửi link qua WhatsApp.
  return { title: "LAVIAN", description: t("title"), robots: { index: false } };
}

export default async function ReviewPage() {
  return <ReviewForm staff={await getRatingStaff()} />;
}
