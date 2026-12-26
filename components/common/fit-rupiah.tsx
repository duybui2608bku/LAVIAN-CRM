"use client";

import { useLocale } from "next-intl";

import { formatRupiah, formatRupiahCompact } from "@/lib/currency";

/** Số tiền trong thẻ số liệu: ô hẹp hơn 9em (theo cỡ chữ của ô) thì tự viết gọn, rê chuột vẫn thấy số đầy đủ. */
export function FitRupiah({ value }: { value: number }) {
  const locale = useLocale();
  return (
    <span className="@container block" title={formatRupiah(value)}>
      <span className="block truncate @max-[9em]:hidden">{formatRupiah(value)}</span>
      <span className="hidden truncate @max-[9em]:block">{formatRupiahCompact(value, locale)}</span>
    </span>
  );
}
