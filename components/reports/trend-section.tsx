"use client";

import * as React from "react";
import { Empty, Segmented, Select, Skeleton, Tooltip } from "antd";
import { useLocale, useTranslations } from "next-intl";
import { TrendingUp } from "lucide-react";

import { getTrend, type Report, type Trend } from "@/app/(app)/reports/actions";
import { todayYmd } from "@/components/common/date-range-filter";
import { Section } from "@/components/common/section";
import { presetRange, type DatePreset, type DateRange } from "@/lib/date-presets";
import { trendRange, type DayRow, type ReportSource } from "@/lib/reports";
import { cn } from "@/lib/utils";

const TREND_PRESETS = ["today", "yesterday", "thisWeek", "lastWeek", "last7", "thisMonth", "lastMonth"] as const satisfies readonly DatePreset[];
/** 3 chỉ số cố định của biểu đồ. */
const SERIES = [
  { metric: "data", color: "var(--chart-1)" },
  { metric: "bookings", color: "var(--chart-2)" },
  { metric: "arrivals", color: "var(--chart-3)" },
] as const;

/**
 * Biểu đồ Theo ngày: tab kỳ riêng (không đổi ô số, phễu, bảng), luôn so sánh Tiềm năng, Tổng Booking, Khách đến.
 * Trùng kỳ của trang thì dùng luôn số đã tải, khác thì tải thêm bằng `getTrend`.
 */
export function TrendSection({ report, pagePending, range, source, reloads, tab, onTabChange, dayLabel, tick }: {
  report: Report | null;
  pagePending: boolean;
  /** Kỳ của trang. */
  range: DateRange;
  source: ReportSource;
  /** Tăng 1 mỗi lần bấm Tải lại. */
  reloads: number;
  /** Tab đang bấm; null = theo kỳ của trang. */
  tab: DatePreset | null;
  onTabChange: (tab: DatePreset) => void;
  dayLabel: (date: string) => string;
  tick: (date: string) => string;
}) {
  const t = useTranslations("reports");
  const tp = useTranslations("common.datePreset");
  const locale = useLocale();
  const [extra, setExtra] = React.useState<Trend | null>(null);
  const [extraPending, startTransition] = React.useTransition();

  const today = todayYmd();
  const { from, to } = tab ? presetRange(tab, today) : trendRange(range.from, range.to);
  const active = tab ?? TREND_PRESETS.find((p) => {
    const r = presetRange(p, today);
    return r.from === from && r.to === to;
  });
  // Lịch hẹn phụ thuộc kỳ (tạo và hẹn cùng kỳ) nên khác kỳ của trang là tải riêng, không cắt từ số của trang.
  const outside = from !== range.from || to !== range.to;

  React.useEffect(() => {
    if (!outside) return;
    let live = true;
    startTransition(async () => {
      const next = await getTrend(from, to, source);
      if (live) setExtra(next);
    });
    return () => { live = false; };
  }, [outside, from, to, source, reloads]);

  const data = outside ? extra : report;
  const rows = (outside ? data?.rows : data?.rows.filter((r) => r.date >= from && r.date <= to)) ?? [];
  const pending = outside ? extraPending : pagePending;

  const legend = (className: string) => (
    <div className={cn("flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground", className)}>
      {SERIES.map((s) => (
        <span key={s.metric} className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="size-2 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden />
          {t(`metric.${s.metric}`)}
        </span>
      ))}
    </div>
  );

  const presets = TREND_PRESETS.map((p) => ({ value: p, label: tp(p) }));
  return (
    <Section
      className="surface p-4 md:max-xl:order-last md:max-xl:col-span-2 @container"
      icon={TrendingUp}
      title={t("trend")}
      extra={
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
          {legend("hidden min-w-0 justify-end @[560px]:flex")}
          <Select<DatePreset> aria-label={t("trend")} className="w-32 shrink-0 @[900px]:hidden!" value={active} placeholder="—"
            onChange={onTabChange} options={presets} />
          <Segmented<string> size="small" aria-label={t("trend")} className="hidden! shrink-0 @[900px]:block!" value={active ?? "__none"}
            onChange={(v) => onTabChange(v as DatePreset)} options={presets} />
        </div>
      }
    >
      {legend("flex @[560px]:hidden")}
      {!data || (pending && !rows.length) ? (
        <Skeleton.Node active className="h-44! w-full! md:h-56!" />
      ) : (
        <div className={cn("fade-load", pending && "is-loading")}>
          <TrendBars rows={rows} tick={tick} locale={locale}
            label={(r) => (
              <div className="flex flex-col gap-0.5">
                <span className="font-medium">{dayLabel(r.date)}</span>
                {SERIES.map((s) => (
                  <span key={s.metric} className="flex items-center gap-1.5 tabular-nums">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden />
                    {t(`metric.${s.metric}`)}: {r[s.metric]?.toLocaleString(locale) ?? "—"}
                  </span>
                ))}
              </div>
            )} />
        </div>
      )}
    </Section>
  );
}

/** Số ngày thấy cùng lúc; kỳ dài hơn thì cuộn ngang. */
const VISIBLE_DAYS = 7;

/** Cột nhóm theo ngày bằng CSS (không thêm thư viện chart). */
function TrendBars({ rows, label, tick, locale }: {
  rows: DayRow[];
  label: (r: DayRow) => React.ReactNode;
  tick: (d: string) => string;
  locale: string;
}) {
  const t = useTranslations("reports");
  const [width, setWidth] = React.useState(0);
  const measure = React.useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  if (!rows.length || SERIES.every((s) => rows.every((r) => r[s.metric] == null)))
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("noData")} />;

  const day = width / Math.min(rows.length, VISIBLE_DAYS);
  const inner = rows.length > VISIBLE_DAYS ? `calc((100% + var(--gap)) * ${rows.length / VISIBLE_DAYS} - var(--gap))` : undefined;
  const max = Math.max(0, ...SERIES.flatMap((s) => rows.map((r) => r[s.metric] ?? 0)));
  const text = (v: number) => v.toLocaleString(locale);
  // Số in trên cột theo chỗ trống thật: đủ rộng thì nằm ngang, hẹp thì xoay dọc, hẹp nữa thì chỉ xem khi rê chuột.
  const widths = SERIES.map((s) => 3 + 6.5 * Math.max(...rows.map((r) => text(r[s.metric] ?? 0).length)));
  const need = Math.max(...widths);
  const labels = widths.reduce((a, b) => a + b) <= day ? "flat" : SERIES.length * 12 <= day ? "upright" : null;
  const top = labels === "upright" ? need + 4 : 20;
  return (
    // key: đổi kỳ thì dựng lại để cuộn về ngày đầu kỳ.
    <div key={`${rows[0].date}_${rows.length}`} ref={measure} className="overflow-x-auto [--gap:8px] sm:[--gap:12px]">
      <div className="flex flex-col gap-1" style={{ width: inner }}>
        <div className="box-content flex h-40 items-end gap-(--gap) border-b border-border md:h-52" style={{ paddingTop: top }}>
          {rows.map((r) => (
            <Tooltip key={r.date} title={label(r)}>
              <div className="group flex min-w-0 flex-1 items-end justify-center gap-px sm:gap-0.5" style={{ height: `calc(100% + ${top}px)`, paddingTop: top }}>
                {SERIES.map((s) => {
                  const v = r[s.metric];
                  return (
                    <div key={s.metric}
                      className="relative min-w-0 flex-1 rounded-t-sm opacity-80 transition-[height,opacity] duration-500 group-hover:opacity-100"
                      style={{ background: s.color, maxWidth: labels === "flat" ? Math.max(48, need) : 48, height: max && v ? `${Math.max((v / max) * 100, 2)}%` : 0 }}
                    >
                      {labels && v != null ? (
                        <span className={cn("absolute bottom-full left-1/2 -translate-x-1/2 text-xs font-medium whitespace-nowrap tabular-nums",
                          labels === "flat" ? "pb-1" : "rotate-180 pt-1 leading-none [writing-mode:vertical-rl]")}>{text(v)}</span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </Tooltip>
          ))}
        </div>
        <div className="flex gap-(--gap)">
          {rows.map((r) => (
            <span key={r.date} className="min-w-0 flex-1 overflow-visible text-center text-[10px] whitespace-nowrap text-muted-foreground">
              {tick(r.date)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
