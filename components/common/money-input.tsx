"use client";

import { InputNumber } from "antd";

import { useCurrency } from "@/components/common/currency";
import { formatRupiah, sanitizeCurrencyInput } from "@/lib/currency";

/** Ô nhập tiền luôn là Rupiah dù header đang chọn VND, vì tiền thật thu bằng Rupiah (định dạng 1.000.000, cho phép số âm khi `min` < 0) — dùng chung mọi form tiền. */
export function MoneyInput(props: { value?: number | null; onChange?: (v: number | null) => void; min?: number; className?: string; ariaLabel?: string; size?: "small" }) {
  return <InputNumber<number> className={props.className ?? "w-full"} min={props.min ?? 0} precision={0} controls={false} prefix="Rp"
    inputMode="numeric" aria-label={props.ariaLabel} value={props.value} onChange={props.onChange} size={props.size}
    formatter={(v) => (v == null || `${v}` === "" ? "" : Number(v).toLocaleString("id-ID"))}
    parser={(v) => {
      const neg = (v ?? "").trim().startsWith("-");
      const n = Number(sanitizeCurrencyInput(v ?? ""));
      return (neg ? -n : n) as unknown as number;
    }} />;
}

/** Số Rupiah cần nhập, đặt cạnh `MoneyInput` khi phần xem quanh nó đang là VND. Đang chọn Rupiah: ẩn vì trùng. */
export function RupiahTarget({ label, idr }: { label: string; idr: number }) {
  if (useCurrency().currency === "IDR" || idr <= 0) return null;
  return <span className="text-sm tabular-nums"><span className="text-muted-foreground">{label}</span> {formatRupiah(idr)}</span>;
}
