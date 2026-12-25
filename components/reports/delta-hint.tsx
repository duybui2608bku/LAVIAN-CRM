"use client";

import { useLocale, useTranslations } from "next-intl";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { change } from "@/lib/reports";
import { cn } from "@/lib/utils";

/** Dòng phụ của thẻ số ở Báo cáo Sales / Master, Quản lý bán hàng: tăng, giảm so với kỳ trước (kỳ trước 0 thì không hiện), kèm chú thích. `lowerIsBetter`: tăng là xấu → đảo màu. */
export function DeltaHint({ cur, prev, note, lowerIsBetter = false }: {
  cur?: number; prev?: number; note?: React.ReactNode; lowerIsBetter?: boolean;
}) {
  const t = useTranslations("salesReport");
  const locale = useLocale();
  const delta = change(cur ?? null, prev ?? null);
  return (
    <span className="flex flex-wrap items-center gap-x-2">
      {delta == null ? null : (
        <span className={cn("inline-flex items-center gap-0.5 font-medium tabular-nums", delta === 0 || delta > 0 !== lowerIsBetter ? "text-success" : "text-destructive")}
          title={t("previous")}>
          {delta >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
          {`${(Math.abs(delta) * 100).toLocaleString(locale, { maximumFractionDigits: 1 })}%`}
        </span>
      )}
      {note}
    </span>
  );
}
