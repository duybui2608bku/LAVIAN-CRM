"use client";

import * as React from "react";
import { Alert, Button, Table, type TableProps } from "antd";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";

import { getTrend, type Trend } from "@/app/(app)/reports/actions";
import { useCurrency } from "@/components/common/currency";
import { DataTable } from "@/components/common/data-table";
import { MetricList } from "@/components/common/metric-list";
import { GROUP_HEAD, groupLineClass, HEAD_GRAY } from "@/components/reports/column-tint";
import { DayLabel } from "@/components/reports/day-label";
import { PeriodFilter, thisMonth, type Period } from "@/components/reports/period-filter";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { convertMoney, formatAdMoney, formatIdr, IDR_CURRENCY } from "@/lib/currency";
import { formatPct } from "@/lib/percent";
import { statsOf, type Stat, type Stats } from "@/lib/report-kpi";
import { AD_MONEY, IDR_MONEY, totals, type DayRow, type Metric, type ReportSource } from "@/lib/reports";
import { cn } from "@/lib/utils";

const GROUPS: readonly { name: string; stats: readonly Stat[] }[] = [
  { name: "Marketing", stats: ["spend", "messages", "costPerMessage", "adsPct"] },
  { name: "Telesales", stats: ["bookings", "newBookings", "oldBookings", "scheduled", "arrivals"] },
  { name: "Sales", stats: ["purchases", "revenue", "paid", "collected", "avgOrder"] },
];
/** Cột cuối, đứng riêng ngoài các nhóm: tính từ số của cả Marketing lẫn Telesales. */
const RATE: Stat = "arrivalRate";
const COLUMN_SETS: readonly (readonly Stat[])[] = [...GROUPS.map((g) => g.stats), [RATE]];
const STRONG: ReadonlySet<Stat> = new Set(["adsPct", "bookings", "arrivalRate", "revenue"]);
const PCT: ReadonlySet<Stat> = new Set(["adsPct", "arrivalRate"]);
const has = (set: ReadonlySet<Metric>, s: Stat) => (set as ReadonlySet<Stat>).has(s);

/** Điện thoại: số ngày hiện sẵn, còn lại sau nút "Xem thêm". */
const DAYS_SHOWN = 7;

/** Bảng Chi tiết từng ngày: kỳ riêng (tháng, quý, tùy chọn), không theo ô ngày của trang. */
export function DailySection({ source, reloads }: {
  source: ReportSource;
  /** Tăng 1 mỗi lần bấm Tải lại. */
  reloads: number;
}) {
  const t = useTranslations("reports");
  const locale = useLocale();
  const mobile = useIsMobile();
  const shown = useCurrency();
  const [period, setPeriod] = React.useState(thisMonth);
  const { mode, from, to } = period;
  const [data, setData] = React.useState<Trend | null>(null);
  const [allDays, setAllDays] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  React.useEffect(() => {
    let live = true;
    startTransition(async () => {
      const next = await getTrend(from, to, source);
      if (live) setData(next);
    });
    return () => { live = false; };
  }, [from, to, source, reloads]);

  const rows = data?.rows ?? [];
  const currency = data?.currency;
  const statsFor = (list: DayRow[]) => statsOf(totals(list, currency, shown.rate));
  const total = rows.length ? statsFor(rows) : null;

  /** Số 0 hiện "-". Tiền không kèm ký hiệu: loại tiền đã chọn ở header. */
  const fmt = (s: Stat, v: number | null) => {
    if (v == null) return "—";
    if (v === 0) return "-";
    if (PCT.has(s)) return formatPct(v, locale);
    const ad = has(AD_MONEY, s);
    if (!ad && !has(IDR_MONEY, s)) return v.toLocaleString(locale);
    const money = convertMoney(v, ad ? currency : IDR_CURRENCY, shown.currency, shown.rate);
    return money == null ? formatAdMoney(v, currency, locale, shown) : formatIdr(money);
  };
  const cell = (s: Stat, v: Stats) => <span className={cn("whitespace-nowrap tabular-nums", v[s] ? s === RATE && "text-primary" : "text-muted-foreground")}>{fmt(s, v[s])}</span>;
  const totalLabel = t(`dailyTotal.${mode}`);

  const controls = <PeriodFilter value={period} ariaLabel={t("daily")} onChange={(p: Period) => { setPeriod(p); setAllDays(false); }} />;
  const error = data?.error ? <Alert type="error" showIcon title={data.error} className="mx-4! mb-4!" /> : null;

  if (mobile) {
    const metrics = (v: Stats) => COLUMN_SETS.flat().map((s) => ({ label: t(`metric.${s}`), value: cell(s, v) }));
    const days = [...rows].reverse(); // ngày mới nhất trước
    return (
      <details className="group surface overflow-hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between p-4 font-semibold">
          {t("daily")}
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
        </summary>
        <div className="px-4 pb-3">{controls}</div>
        {error}
        <div className={cn("fade-load", pending && data && "is-loading")}>
          <MetricList className="border-t border-border [&_dl]:grid-cols-2" loading={!data} empty={t("noData")} rows={[
            ...(total && rows.length > 1 ? [{ key: "total", title: totalLabel, strong: true, metrics: metrics(total) }] : []),
            ...(allDays ? days : days.slice(0, DAYS_SHOWN)).map((r) => ({ key: r.date, title: <DayLabel date={r.date} />, metrics: metrics(statsFor([r])) })),
          ]} />
          {days.length > DAYS_SHOWN ? (
            <div className="flex justify-center border-t border-border py-1">
              <Button type="link" aria-expanded={allDays} onClick={() => setAllDays(!allDays)}>
                {allDays ? t("showLess") : t("showMore", { n: days.length - DAYS_SHOWN })}
              </Button>
            </div>
          ) : null}
        </div>
      </details>
    );
  }

  type Row = { date: string; stats: Stats };
  const cells = COLUMN_SETS.flatMap((stats) => stats.map((stat, i) => ({
    stat, align: stat === RATE ? "center" as const : "right" as const, className: groupLineClass(i === 0, STRONG.has(stat)),
  })));
  const column = ({ stat, align, className }: (typeof cells)[number]) => ({
    key: stat, align, className,
    title: <span className="whitespace-nowrap">{t(`metric.${stat}`)}</span>,
    render: (_: unknown, r: Row) => cell(stat, r.stats),
  });
  const columns: TableProps<Row>["columns"] = [
    { key: "date", title: t("date"), fixed: "left", width: 110, render: (_, r) => <DayLabel date={r.date} /> },
    ...GROUPS.map((g) => ({
      key: g.name, title: g.name, align: "center" as const,
      className: GROUP_HEAD,
      children: cells.filter((c) => g.stats.includes(c.stat)).map(column),
    })),
    column(cells.at(-1)!),
  ];
  return (
    <section className="surface overflow-hidden">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 p-4">
        <h3 className="text-sm font-semibold">{t("daily")}</h3>
        {controls}
      </div>
      {error}
      {/* `sticky` tách tiêu đề thành bảng riêng như bảng của Telesales: để chung, hàng tên nhóm bị trắng trên trình duyệt chủ dự án. */}
      <DataTable<Row> sticky className={cn("rounded-none! border-0! shadow-none!", HEAD_GRAY)} rowKey="date" pageSize={0}
        loading={pending || !data} empty={t("noData")} columns={columns}
        dataSource={rows.map((r) => ({ date: r.date, stats: statsFor([r]) }))}
        summary={() => total ? (
          <Table.Summary>
            <Table.Summary.Row className="font-semibold">
              <Table.Summary.Cell index={0}>{totalLabel}</Table.Summary.Cell>
              {cells.map((c, i) => (
                <Table.Summary.Cell key={c.stat} index={i + 1} align={c.align} className={c.className}>{cell(c.stat, total)}</Table.Summary.Cell>
              ))}
            </Table.Summary.Row>
          </Table.Summary>
        ) : null} />
    </section>
  );
}
