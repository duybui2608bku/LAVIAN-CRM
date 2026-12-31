"use client";

import * as React from "react";
import { Empty, Segmented, Select, Skeleton, Tag, Tooltip } from "antd";
import { useLocale, useTranslations } from "next-intl";
import { TrendingUp } from "lucide-react";

import { getTrend, type Report, type Trend } from "@/app/(app)/reports/actions";
import { useCurrency } from "@/components/common/currency";
import { todayYmd } from "@/components/common/date-range-filter";
import { Section } from "@/components/common/section";
import { convertMoney, IDR_CURRENCY } from "@/lib/currency";
import { presetRange, type DatePreset, type DateRange } from "@/lib/date-presets";
import { AD_MONEY, IDR_MONEY, trendRange, type DayRow, type ReportSource } from "@/lib/reports";
import { cn } from "@/lib/utils";

const TREND_METRICS = ["spend", "messages", "data", "bookings", "deposits", "scheduled", "arrivals", "purchases", "revenue", "collected"] as const;
type TrendMetric = (typeof TREND_METRICS)[number];
const TREND_PRESETS = ["today", "yesterday", "thisWeek", "lastWeek", "last7", "thisMonth", "lastMonth"] as const satisfies readonly DatePreset[];
type Series = { metric: TrendMetric; color: string };

/** Mỗi ô 1 màu: bỏ bớt chỉ số thì chỉ số còn lại giữ màu. Số ô = số chỉ số so sánh tối đa. */
const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)"];

/**
 * Biểu đồ Theo ngày: tab kỳ riêng (không đổi ô số, phễu, bảng) + so sánh tối đa 3 chỉ số.
 * Trùng kỳ của trang thì dùng luôn số đã tải, khác thì tải thêm bằng `getTrend`.
 */
export function TrendSection({ report, pagePending, range, source, reloads, tab, onTabChange, format, dayLabel, tick }: {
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
  format: (m: TrendMetric, v: number | null, adCurrency?: string | null) => string;
  dayLabel: (date: string) => string;
  tick: (date: string) => string;
}) {
  const t = useTranslations("reports");
  const tp = useTranslations("common.datePreset");
  const locale = useLocale();
  const [slots, setSlots] = React.useState<(TrendMetric | null)[]>(["data", "bookings", "arrivals"]);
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

  // Tiền vẽ theo loại tiền chọn ở header; tiền quảng cáo không có tỷ giá thì giữ gốc và tách khung.
  const { currency: shown, rate } = useCurrency();
  const currency = data?.currency;
  const panelOf = (m: TrendMetric) =>
    IDR_MONEY.has(m) ? "money" : !AD_MONEY.has(m) ? "count" : convertMoney(1, currency, shown, rate) == null ? "adMoney" : "money";
  const valueOf = (m: TrendMetric, r: DayRow) =>
    IDR_MONEY.has(m) ? convertMoney(r[m], IDR_CURRENCY, shown, rate) : AD_MONEY.has(m) ? (convertMoney(r[m], currency, shown, rate) ?? r[m]) : r[m];

  const series = slots.flatMap((metric, i) => (metric ? [{ metric, color: COLORS[i] }] : []));
  const panels = (["count", "money", "adMoney"] as const)
    .map((p) => series.filter((s) => panelOf(s.metric) === p)).filter((p) => p.length);
  // Chỉ số còn lại giữ ô (màu) cũ, chỉ số mới vào ô trống; luôn còn ít nhất 1.
  const pick = (next: TrendMetric[]) => {
    if (!next.length) return;
    const added = next.filter((m) => !slots.includes(m));
    setSlots(slots.map((m) => (m && next.includes(m) ? m : added.shift() ?? null)));
  };
  const metrics = (className: string) => (
    <Select<TrendMetric[]> mode="multiple" aria-label={t("trendCompare")} className={cn("min-h-[34px] items-center!", className)} value={series.map((s) => s.metric)}
      onChange={pick} maxCount={COLORS.length} maxTagCount="responsive" maxTagPlaceholder={(rest) => `+${rest.length}`} showSearch={false} popupMatchSelectWidth={false} listHeight={320}
      options={TREND_METRICS.map((m) => ({ value: m, label: t(`metric.${m}`) }))}
      tagRender={({ value, label, onClose }) => {
        const color = series.find((s) => s.metric === value)?.color;
        return (
          <Tag closable={series.length > 1 && !!color} onClose={onClose} className="me-1! inline-flex! items-center gap-1.5"
            onMouseDown={(e) => e.stopPropagation()}>
            {color ? <span className="size-2 shrink-0 rounded-full" style={{ background: color }} aria-hidden /> : null}
            {label}
          </Tag>
        );
      }} />
  );

  const presets = TREND_PRESETS.map((p) => ({ value: p, label: tp(p) }));
  return (
    <Section
      className="surface p-4 md:max-xl:order-last md:max-xl:col-span-2 @container"
      icon={TrendingUp}
      title={t("trend")}
      extra={
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
          {metrics("min-w-0 max-w-[360px] flex-1 @max-[420px]:hidden!")}
          <Select<DatePreset> aria-label={t("trend")} className="w-32 shrink-0 @[900px]:hidden!" value={active} placeholder="—"
            onChange={onTabChange} options={presets} />
          <Segmented<string> size="small" aria-label={t("trend")} className="hidden! shrink-0 @[900px]:block!" value={active ?? "__none"}
            onChange={(v) => onTabChange(v as DatePreset)} options={presets} />
        </div>
      }
    >
      {metrics("w-full @[420px]:hidden!")}
      {!data || (pending && !rows.length) ? (
        <Skeleton.Node active className="h-44! w-full! md:h-56!" />
      ) : (
        <div className={cn("fade-load", pending && "is-loading")}>
          <TrendBars rows={rows} panels={panels} value={valueOf} tick={tick} locale={locale}
            isMoney={(m) => panelOf(m) !== "count"}
            label={(r) => (
              <div className="flex flex-col gap-0.5">
                <span className="font-medium">{dayLabel(r.date)}</span>
                {series.map((s) => (
                  <span key={s.metric} className="flex items-center gap-1.5 tabular-nums">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden />
                    {t(`metric.${s.metric}`)}: {format(s.metric, r[s.metric], currency)}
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

/** Cột nhóm theo ngày bằng CSS (không thêm thư viện chart). Mỗi khung 1 thang; các khung chung trục ngày. */
function TrendBars({ rows, panels, value, isMoney, label, tick, locale }: {
  rows: DayRow[];
  panels: Series[][];
  value: (m: TrendMetric, r: DayRow) => number | null;
  isMoney: (m: TrendMetric) => boolean;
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
  if (!rows.length || panels.every((p) => p.every((s) => rows.every((r) => value(s.metric, r) == null))))
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("noData")} />;

  const day = width / Math.min(rows.length, VISIBLE_DAYS);
  const inner = rows.length > VISIBLE_DAYS ? `calc((100% + var(--gap)) * ${rows.length / VISIBLE_DAYS} - var(--gap))` : undefined;
  return (
    // key: đổi kỳ thì dựng lại để cuộn về ngày đầu kỳ.
    <div key={`${rows[0].date}_${rows.length}`} ref={measure} className="overflow-x-auto [--gap:8px] sm:[--gap:12px]">
      <div className="flex flex-col gap-1" style={{ width: inner }}>
        {panels.map((series) => {
          const max = Math.max(0, ...series.flatMap((s) => rows.map((r) => value(s.metric, r) ?? 0)));
          const money = isMoney(series[0].metric);
          const text = (v: number) => v.toLocaleString(locale, money ? { notation: "compact", maximumFractionDigits: 1 } : undefined);
          // Số in trên cột theo chỗ trống thật: đủ rộng thì nằm ngang, hẹp thì xoay dọc, hẹp nữa thì chỉ xem khi rê chuột.
          const widths = series.map((s) => 3 + 6.5 * Math.max(...rows.map((r) => text(value(s.metric, r) ?? 0).length)));
          const need = Math.max(...widths);
          const labels = widths.reduce((a, b) => a + b) <= day ? "flat" : series.length * 12 <= day ? "upright" : null;
          const top = labels === "upright" ? need + 4 : 20;
          return (
            <div key={series[0].metric} className={cn("box-content flex items-end border-b border-border gap-(--gap)", panels.length > 1 ? "h-24" : "h-40 md:h-52")} style={{ paddingTop: top }}>
              {rows.map((r) => (
                <Tooltip key={r.date} title={label(r)}>
                  <div className="group flex min-w-0 flex-1 items-end justify-center gap-px sm:gap-0.5" style={{ height: `calc(100% + ${top}px)`, paddingTop: top }}>
                    {series.map((s) => {
                      const v = value(s.metric, r);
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
          );
        })}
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
