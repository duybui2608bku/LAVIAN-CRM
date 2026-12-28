"use client";

import { useLocale } from "next-intl";

import { useCurrency } from "@/components/common/currency";
import { useMoney } from "@/hooks/use-money";
import { formatCompactFromIdr } from "@/lib/currency";

/** Số tiền (gốc Rupiah) trong thẻ số liệu: ô hẹp hơn 9em (theo cỡ chữ của ô) thì tự viết gọn, rê chuột vẫn thấy số đầy đủ. `shrink` (trong StatRow): chữ co theo ô trước, vẫn chật mới viết gọn. */
export function FitMoney({ value, shrink }: { value: number; shrink?: boolean }) {
  const locale = useLocale();
  const currency = useCurrency();
  const full = useMoney()(value);
  const money = (
    <span className="@container block" title={full}>
      <span className="block truncate @max-[9em]:hidden">{full}</span>
      <span className="hidden truncate @max-[9em]:block">{formatCompactFromIdr(value, locale, currency)}</span>
    </span>
  );
  return shrink ? <span className="block text-[clamp(12px,11cqw,1em)]">{money}</span> : money;
}
