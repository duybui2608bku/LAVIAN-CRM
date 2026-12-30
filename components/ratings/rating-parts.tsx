"use client";

import Link from "next/link";
import { Tabs } from "antd";
import { Star } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { DASH } from "@/components/common/cells";
import type { ReviewSource } from "@/lib/external-reviews";
import { LOW_STARS } from "@/lib/ratings";
import { cn } from "@/lib/utils";

/** Tab của trang Đánh giá: link của CRM, rồi mỗi nguồn trong `review_sources` một tab. */
export function RatingTabs({ active, sources }: { active: string; sources: ReviewSource[] }) {
  const t = useTranslations("ratings");
  return <Tabs activeKey={active} tabBarStyle={{ margin: 0 }} items={[
    { key: "link", label: <Link href="/ratings" className="text-inherit!">{t("linkTab")}</Link> },
    ...sources.map((s) => ({ key: s.key, label: <Link href={`/ratings?source=${s.key}`} className="text-inherit!">{s.name}</Link> })),
  ]} />;
}

export function Stars({ value }: { value: number }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 font-semibold tabular-nums", value <= LOW_STARS && "text-destructive")}>
      {value}<Star className="size-3.5 fill-warning text-warning" aria-hidden />
    </span>
  );
}

/** Điểm trung bình trong ô số; null = chưa có lượt nào. */
export function AverageStars({ value }: { value: number | null }) {
  const format = useFormatter();
  if (value === null) return DASH;
  return <span className="inline-flex items-center gap-1.5">
    {format.number(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}<Star className="size-4 fill-warning text-warning" aria-hidden />
  </span>;
}
