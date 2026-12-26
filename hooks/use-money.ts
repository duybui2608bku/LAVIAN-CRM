"use client";

import { useCallback } from "react";
import { useLocale } from "next-intl";

import { formatFromIdr, reportCurrency } from "@/lib/currency";

/**
 * Hàm hiện số tiền (gốc Rupiah) theo ngôn ngữ: tiếng Việt → VND, còn lại → Rupiah. Dùng cho mọi chỗ chỉ xem.
 * Form nhập tiền, giới hạn cạnh ô nhập và bản in cho khách: `formatRupiah`, vì tiền thật thu bằng Rupiah.
 */
export function useMoney() {
  const currency = reportCurrency(useLocale());
  return useCallback((idr: number | null | undefined) => formatFromIdr(idr, currency), [currency]);
}
