"use client";

import { useCallback } from "react";

import { useCurrency } from "@/components/common/currency";
import { formatFromIdr } from "@/lib/currency";

/**
 * Hàm hiện số tiền (gốc Rupiah) theo loại tiền chọn ở header (mặc định Rupiah). Dùng cho mọi chỗ chỉ xem.
 * Form nhập tiền, giới hạn cạnh ô nhập và bản in cho khách: `formatRupiah`, vì tiền thật thu bằng Rupiah.
 */
export function useMoney() {
  const { currency, rate } = useCurrency();
  return useCallback((idr: number | null | undefined) => formatFromIdr(idr, { currency, rate }), [currency, rate]);
}
