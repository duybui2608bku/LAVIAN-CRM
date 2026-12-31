"use client";

import { useMoney } from "@/hooks/use-money";

/** Số tiền đầy đủ (gốc Rupiah) trong ô số liệu: số dài hơn bề ngang ô thì chữ tự nhỏ lại (0,55em mỗi ký tự), nhỏ nhất 10px. */
export function FitMoney({ value }: { value: number }) {
  const full = useMoney()(value);
  return (
    <span className="@container block" title={full}>
      <span className="block truncate" style={{ fontSize: `clamp(10px, ${100 / (full.length * 0.55)}cqw, 1em)` }}>{full}</span>
    </span>
  );
}
