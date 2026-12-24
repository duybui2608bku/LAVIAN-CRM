"use client";

import { useLocale } from "next-intl";

export type DonutSlice = { key: string; label: string; value: number; color: string };

const R = 40;
const C = 2 * Math.PI * R;

/** Biểu đồ tròn của các báo cáo: tổng ở giữa, nhãn + số + % ở chú thích (không chỉ dựa vào màu). `slices` null = chưa có dữ liệu. */
export function Donut({ slices, label, ariaLabel }: { slices: DonutSlice[] | null; label: string; ariaLabel: string }) {
  const locale = useLocale();
  const num = (v: number) => v.toLocaleString(locale);
  const pct = (v: number) => `${(v * 100).toLocaleString(locale, { maximumFractionDigits: 1 })}%`;
  const list = slices ?? [];
  const total = list.reduce((n, s) => n + s.value, 0);
  const GAP = list.filter((s) => s.value).length > 1 ? 1.5 : 0; // khe 2px giữa lát
  const arcs = list.map((s, i) => ({
    ...s,
    len: total ? (s.value / total) * C : 0,
    offset: total ? (list.slice(0, i).reduce((n, x) => n + x.value, 0) / total) * C : 0,
  }));
  return (
    <div className="flex flex-1 flex-wrap items-center justify-center gap-x-8 gap-y-4 py-2">
      <div className="relative size-48 shrink-0 sm:size-52">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img" aria-label={ariaLabel}>
          <circle cx="50" cy="50" r={R} fill="none" stroke="var(--muted)" strokeWidth="14" />
          {arcs.filter((s) => s.len).map((s) => (
            <circle key={s.key} cx="50" cy="50" r={R} fill="none" stroke={s.color} strokeWidth="14"
              strokeDasharray={`${Math.max(s.len - GAP, 0.5)} ${C}`} strokeDashoffset={-s.offset}>
              <title>{`${s.label}: ${num(s.value)} (${pct(s.value / total)})`}</title>
            </circle>
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-semibold tabular-nums">{total ? num(total) : "-"}</span>
          <span className="text-sm text-muted-foreground">{label}</span>
        </div>
      </div>
      <ul className="flex min-w-44 flex-col gap-2.5 text-sm">
        {list.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span className="size-3 shrink-0 rounded-sm" style={{ background: s.color }} />
            <span className="flex-1 truncate">{s.label}</span>
            {/* Không có số → chỉ "-" (không "0 (-)"). */}
            <span className="tabular-nums">
              {s.value ? (
                <>
                  <span className="font-medium">{num(s.value)}</span>
                  <span className="text-xs text-muted-foreground"> ({pct(s.value / total)})</span>
                </>
              ) : (
                <span className="text-muted-foreground">-</span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
