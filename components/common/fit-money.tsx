"use client";

import { useLocale } from "next-intl";

import { useMoney } from "@/hooks/use-money";
import { formatCompactFromIdr } from "@/lib/currency";

/** Số tiền (gốc Rupiah) trong thẻ số liệu: ô hẹp hơn 9em (theo cỡ chữ của ô) thì tự viết gọn, rê chuột vẫn thấy số đầy đủ. */
export function FitMoney({ value }: { value: number }) {
  const locale = useLocale();
  const full = useMoney()(value);
  return (
    <span className="@container block" title={full}>
      <span className="block truncate @max-[9em]:hidden">{full}</span>
      <span className="hidden truncate @max-[9em]:block">{formatCompactFromIdr(value, locale)}</span>
    </span>
  );
}
