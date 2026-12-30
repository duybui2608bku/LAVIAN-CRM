"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { DateRange } from "@/lib/date-presets";

/**
 * Lọc ngày qua URL (?from=&to=): ô ngày đổi NGAY khi chọn, dữ liệu cũ giữ nguyên trên màn hình tới khi server trả dữ liệu mới
 * (`pending` = đang chờ → làm mờ bảng / thẻ số), không nhảy về đầu trang.
 */
export function useRangeNav(path: string, current: DateRange) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [range, setRange] = useOptimistic(current);
  const goRange = ({ from, to }: DateRange) => {
    if (!from) return;
    const next = { from, to: to || from };
    start(() => {
      setRange(next);
      router.push(`${path}${path.includes("?") ? "&" : "?"}from=${next.from}&to=${next.to}`, { scroll: false });
    });
  };
  return { range, pending, goRange };
}
