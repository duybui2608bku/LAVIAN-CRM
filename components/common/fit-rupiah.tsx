"use client";

import { useLocale } from "next-intl";

import { CountShare } from "@/components/reports/count-share";
import { formatRupiah, formatRupiahCompact } from "@/lib/currency";
import { cn } from "@/lib/utils";

/** Số tiền trong thẻ số liệu: ô hẹp hơn 9em (theo cỡ chữ của ô) thì tự viết gọn, rê chuột vẫn thấy số đầy đủ. `share`: tỉ lệ cạnh số ("Rp 10.000.000 - 100%"), cần ô rộng 13em. */
export function FitRupiah({ value, share = null }: { value: number; share?: string | null }) {
  const locale = useLocale();
  return (
    <span className="@container block" title={formatRupiah(value)}>
      <span className={cn("block truncate", share == null ? "@max-[9em]:hidden" : "@max-[13em]:hidden")}>
        <CountShare value={formatRupiah(value)} share={share} />
      </span>
      <span className={cn("hidden truncate", share == null ? "@max-[9em]:block" : "@max-[13em]:block")}>
        <CountShare value={formatRupiahCompact(value, locale)} share={share} />
      </span>
    </span>
  );
}
