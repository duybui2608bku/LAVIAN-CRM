"use client";

import * as React from "react";
import { Alert, Button, Empty, Segmented, Select, Table, Tooltip } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowDownRight,
  ArrowUpRight,
  Calculator,
  CalendarCheck,
  CalendarClock,
  CircleCheck,
  ChevronDown,
  CreditCard,
  Filter,
  HandCoins,
  Info,
  MessageCircle,
  Percent,
  UserPlus,
  ReceiptText,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { getReport, type Report } from "@/app/(app)/reports/actions";
import { useSheetData } from "@/components/common/sheet-data";
import { SHEET_ENABLED } from "@/lib/sheet-data";
import { DataTable } from "@/components/common/data-table";
import { MetricList } from "@/components/common/metric-list";
import { staffLabel } from "@/components/common/user-avatar";
import { Section } from "@/components/common/section";
import { StatCard, type IconTone } from "@/components/common/stat-card";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { initialRange } from "@/components/common/date-range-filter";
import { TelesalesSummary } from "@/components/reports/telesales-report-view";
import { SalesTeamTable } from "@/components/reports/sales-report-view";
import { MasterTable } from "@/components/reports/master-report-view";
import { CountShare } from "@/components/reports/count-share";
import { ReportBreakdown } from "@/components/reports/report-breakdown";
import { FunnelChart } from "@/components/reports/telesales-charts";
import { ReportToolbar } from "@/components/reports/report-toolbar";
import { convertMoney, formatFromIdr, IDR_CURRENCY, reportCurrency } from "@/lib/currency";
import {
  AD_MONEY,
  change,
  FUNNEL,
  IDR_MONEY,
  LOWER_IS_BETTER,
  METRICS,
  ratio,
  REPORT_SOURCES,
  SALES_RATE,
  totals,
  type DayRow,
  type Metric,
  type ReportSource,
  type Totals,
} from "@/lib/reports";
import { cn } from "@/lib/utils";

const META: Record<Metric, { icon: React.ElementType; tone: IconTone }> = {
  spend: { icon: Wallet, tone: "primary" },
  messages: { icon: MessageCircle, tone: "info" },
  costPerMessage: { icon: Calculator, tone: "info" },
  data: { icon: UserPlus, tone: "success" },
  adsPct: { icon: Percent, tone: "warning" },
  bookings: { icon: CalendarCheck, tone: "primary" },
  deposits: { icon: HandCoins, tone: "warning" },
  arrivals: { icon: CircleCheck, tone: "success" },
  arrivedSameDay: { icon: CalendarClock, tone: "info" },
  purchases: { icon: CreditCard, tone: "primary" },
  avgOrder: { icon: Calculator, tone: "primary" },
  revenue: { icon: ReceiptText, tone: "success" },
};

const FB_METRICS: ReadonlySet<Metric> = new Set(["spend", "messages", "costPerMessage", "adsPct"]);

/** Ô số: hàng trên quảng cáo và tiền, hàng dưới hành trình khách. */
const MONEY_ROW: readonly Metric[] = ["spend", "messages", "data", "revenue", "avgOrder"];
const VISIT_ROW: readonly Metric[] = ["bookings", "deposits", "arrivals", "arrivedSameDay", "purchases"];
/** Chỉ số phụ nằm chung ô, cạnh số chính; `unit` = khoá `reports.hint`. */
const SUB_METRIC: Partial<Record<Metric, { metric: Metric; unit: "perMessage" | "ads" }>> = {
  messages: { metric: "costPerMessage", unit: "perMessage" },
  revenue: { metric: "adsPct", unit: "ads" },
};

/** Chi tiết từng ngày: số dòng hiện sẵn, còn lại sau nút "Xem thêm". */
const DAYS_SHOWN = 7;

/** Ô số kèm tỉ lệ so với Tin nhắn. */
const OF_MESSAGES: ReadonlySet<Metric> = new Set(["data", "bookings", "deposits", "arrivals", "purchases"]);

/** Cột bảng Chi tiết từng ngày; %Ads đứng cuối, sau Doanh thu. */
const STAT_ONLY: readonly Metric[] = ["avgOrder", "arrivedSameDay"];
const DAY_METRICS: Metric[] = [...METRICS.filter((m) => !STAT_ONLY.includes(m) && m !== "adsPct"), "adsPct"];

export function ReportsView() {
  const t = useTranslations("reports");
  const locale = useLocale();
  const mobile = useIsMobile();
  const [range, setRange] = React.useState(() => initialRange("last7"));
  // Mặc định theo switch "Hiện dữ liệu sheet cũ": bật → Tất cả, tắt → chỉ CRM.
  const [source, setSource] = React.useState<ReportSource>(useSheetData().show ? "all" : "crm");
  const [report, setReport] = React.useState<Report | null>(null);
  const [pending, startTransition] = React.useTransition();
  const [chartMetric, setChartMetric] = React.useState<Metric>("data");
  const [allDays, setAllDays] = React.useState(false);
  const requestId = React.useRef(0);

  const load = React.useCallback(() => {
    const current = ++requestId.current;
    startTransition(async () => {
      const next = await getReport(range.from, range.to || range.from, source);
      if (current === requestId.current) setReport(next);
    });
  }, [range, source]);
  React.useEffect(load, [load]);

  // ---- Định dạng ----
  const currency = report?.currency;
  /** Chỉ số của 1 ngày (dòng bảng / cột biểu đồ). */
  const dayTotals = (r: DayRow): Totals => totals([r], currency);
  // Cả trang dùng 1 loại tiền theo ngôn ngữ; tiền quảng cáo lạ (không có tỷ giá) thì giữ nguyên gốc.
  const shown = reportCurrency(locale);
  const money = (idr: number) => formatFromIdr(idr, shown);
  const adMoney = new Intl.NumberFormat(
    locale,
    currency ? { style: "currency", currency, maximumFractionDigits: 0 } : { maximumFractionDigits: 0 },
  );
  const fmt = (m: Metric, v: number | null): string => {
    if (v == null) return "—";
    if (m === "adsPct") return pct(v);
    if (IDR_MONEY.has(m)) return money(v);
    if (AD_MONEY.has(m)) {
      const idr = convertMoney(v, currency, IDR_CURRENCY);
      return idr == null ? adMoney.format(Math.round(v)) : money(idr);
    }
    return v.toLocaleString(locale);
  };
  const pct = (v: number | null) =>
    v == null ? "—" : `${(v * 100).toLocaleString(locale, { maximumFractionDigits: 1 })}%`;
  /** Tỉ lệ so với Tin nhắn; chỉ số không có tỉ lệ / thiếu số → null. */
  const shareOf = (m: Metric, v: Totals) => (OF_MESSAGES.has(m) ? ratio(v[m], v.messages) : null);
  const ddmm = (d: string) => dayjs(d).format("DD/MM");
  const weekday = (d: string) =>
    new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

  // ---- Chia kỳ hiện tại / kỳ trước ----
  const to = range.to || range.from;
  const rows = report?.rows.filter((r) => r.date >= range.from && r.date <= to) ?? [];
  const prevRows = report ? report.rows.filter((r) => r.date < range.from) : [];
  const cur = report ? totals(rows, currency) : null;
  const prev = report ? totals(prevRows, currency) : null;
  const errorOf = (m: Metric) => ((FB_METRICS.has(m) ? report?.errors.fb : null) ?? report?.errors.db);

  const chartOptions = (["spend", "messages", "data", "bookings", "deposits", "arrivals", "purchases", "revenue"] as const)
    .map((m) => ({ value: m, label: t(`metric.${m}`) }));
  const sales = report?.sales ?? [];
  const salesMetrics = (row: { collected: number; commission: number }) => [
    { label: t("collected"), value: money(row.collected) },
    { label: t("commission"), value: money(row.commission) },
  ];
  const closeRate = ratio(cur?.purchases ?? null, cur?.arrivals ?? null);
  const dayCell = (m: Metric, v: Totals) => {
    const share = shareOf(m, v);
    return <CountShare value={fmt(m, v[m])} share={share == null ? null : pct(share)} />;
  };
  const dayMetrics = (v: Totals) => DAY_METRICS.map((m) => {
    const share = shareOf(m, v);
    return { label: t(`metric.${m}`), value: fmt(m, v[m]), sub: share == null ? undefined : `- ${pct(share)}` };
  });
  /** Mũi tên tăng / giảm so với kỳ trước; thiếu số → null. */
  const deltaOf = (m: Metric, suffix?: string) => {
    const delta = change(cur?.[m] ?? null, prev?.[m] ?? null);
    if (delta == null) return null;
    const good = delta === 0 ? null : LOWER_IS_BETTER.has(m) ? delta < 0 : delta > 0;
    return (
      <span
        className={cn(
          "inline-flex items-center gap-0.5 font-medium tabular-nums",
          good != null && m !== "spend" && (good ? "text-success" : "text-destructive"),
        )}
        title={t("vsPrevious", { value: fmt(m, prev?.[m] ?? null) })}
      >
        {delta === 0 ? null : delta > 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
        {pct(Math.abs(delta))}{suffix ? ` ${suffix}` : null}
      </span>
    );
  };
  // Ngày mới nhất trước; dòng Tổng vẫn tính cả kỳ.
  const days = [...rows].reverse();
  const shownDays = allDays ? days : days.slice(0, DAYS_SHOWN);
  const moreDays = days.length > DAYS_SHOWN ? (
    <Button type="link" className="self-center" aria-expanded={allDays} onClick={() => setAllDays(!allDays)}>
      {allDays ? t("showLess") : t("showMore", { n: days.length - DAYS_SHOWN })}
    </Button>
  ) : null;

  return (
    <>
      <ReportToolbar range={{ from: range.from, to }} onRangeChange={(r) => { setRange(r); setAllDays(false); }} pending={pending} onReload={load}>
        {/* Nguồn: CRM / dữ liệu cũ import từ Google Sheet (khách, lịch hẹn, thẻ có sheet_ref). */}
        {SHEET_ENABLED && <Segmented<ReportSource> aria-label={t("dataSource")} value={source} onChange={setSource}
          options={REPORT_SOURCES.map((s) => ({ value: s, label: t(`dataSources.${s}`) }))} />}
      </ReportToolbar>

      {report?.error ? <Alert type="error" showIcon title={report.error} /> : null}
      {report && (report.errors.fb || report.errors.db) ? (
        <Alert
          type="warning"
          showIcon
          title={t("sourceError")}
          description={[
            report.errors.fb && `Facebook Ads: ${report.errors.fb}`,
            report.errors.db && `CRM: ${report.errors.db}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        />
      ) : null}

      {/* Nguồn CRM bỏ qua dữ liệu sheet cũ có trong kỳ → nói rõ, đổi nguồn ngay tại đây. */}
      {report?.hidden ? (
        <Alert
          type="info"
          showIcon
          title={t("hidden", {
            customers: report.hidden.customers.toLocaleString(locale),
            bookings: report.hidden.bookings.toLocaleString(locale),
            revenue: money(report.hidden.revenue),
          })}
          action={<Button size="small" onClick={() => setSource("all")}>{t("showAllSources")}</Button>}
        />
      ) : null}

      {/* 10 ô: 5 ô tiền hàng trên, 5 ô khách hàng dưới; hẹp thì 2 ô mỗi hàng. */}
      <div className="@container">
        <div
          className={cn(
            "fade-load grid grid-cols-2 gap-3 @min-[900px]:grid-cols-5 [&>.surface]:@container [&_p.truncate]:whitespace-normal [&_.truncate.tabular-nums]:whitespace-normal",
            pending && report && "is-loading",
          )}
        >
          {[...MONEY_ROW, ...VISIT_ROW].map((m) => {
            const value = cur?.[m] ?? null;
            const share = cur ? shareOf(m, cur) : null;
            const sub = SUB_METRIC[m];
            const subValue = sub ? (cur?.[sub.metric] ?? null) : null;
            return (
              <StatCard
                key={m}
                label={t(`metric.${m}`)}
                icon={META[m].icon}
                iconTone={META[m].tone}
                loading={!report}
                value={
                  value == null && errorOf(m) ? (
                    <Tooltip title={errorOf(m)}>
                      <span className="text-muted-foreground">—</span>
                    </Tooltip>
                  ) : (
                    <>
                      <span className={MONEY_ROW.includes(m) ? "text-[clamp(12px,11cqw,1em)]" : undefined} title={fmt(m, value)}>{fmt(m, value)}</span>
                      {share != null ? (
                        <span className="text-sm font-medium text-muted-foreground" title={t("hint.ofMessages", { pct: pct(share) })}>
                          {" "}- {pct(share)}
                        </span>
                      ) : null}
                      {sub && subValue != null ? (
                        <span className="text-sm font-medium text-muted-foreground">
                          {" "}- {fmt(sub.metric, subValue)} {t(`hint.${sub.unit}`)}
                        </span>
                      ) : null}
                    </>
                  )
                }
                hint={
                  <span className="flex flex-wrap items-center gap-x-2">
                    {deltaOf(m)}
                    {sub ? deltaOf(sub.metric, t(`hint.${sub.unit}`)) : null}
                    {m === "purchases" && cur ? t("hint.closeRate", { pct: pct(closeRate) }) : null}
                  </span>
                }
              />
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,3fr)_minmax(0,6fr)_minmax(0,3fr)]">
        <Section
          className="surface p-4"
          icon={Filter}
          title={t("funnel")}
          extra={
            <Tooltip title={t("funnelNote")}>
              <button type="button" aria-label={t("funnelNote")} className="text-muted-foreground hover:text-primary">
                <Info className="size-4" />
              </button>
            </Tooltip>
          }
        >
          <FunnelChart
            ariaLabel={t("funnel")}
            steps={FUNNEL.map((m, i) => {
              const value = cur?.[m] ?? null;
              const rate = ratio(value, cur?.[FUNNEL[Math.max(0, i - 1)]] ?? null);
              return { label: t(`metric.${m}`), value: fmt(m, value), detail: rate == null ? undefined : pct(rate) };
            })}
          />
        </Section>

        <Section
          className="surface p-4 md:max-xl:order-last md:max-xl:col-span-2 @container"
          icon={TrendingUp}
          title={t("trend")}
          extra={
            <>
              <Select<Metric> aria-label={t("trend")} className="w-36 @[620px]:hidden!" value={chartMetric}
                onChange={setChartMetric} options={chartOptions} />
              <Segmented<Metric> size="small" className="hidden! @[620px]:block!" value={chartMetric}
                onChange={setChartMetric} options={chartOptions} />
            </>
          }
        >
          <TrendBars
            rows={rows}
            value={(r) => dayTotals(r)[chartMetric]}
            label={(r) => `${weekday(r.date)} ${ddmm(r.date)}: ${fmt(chartMetric, dayTotals(r)[chartMetric])}`}
            tick={ddmm}
          />
        </Section>
        <ReportBreakdown report={report} />
      </div>

      {mobile ? (
        <details className="group surface overflow-hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between p-4 font-semibold">
            {t("daily")}
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
          </summary>
          <div className={cn("fade-load", pending && report && "is-loading")}>
            <MetricList
              className="[&_dl]:grid-cols-2"
              loading={!report}
              rows={[
                ...(cur && rows.length > 1
                  ? [{ key: "total", title: t("total"), strong: true, metrics: dayMetrics(cur) }]
                  : []),
                ...shownDays.map((r) => ({
                  key: r.date,
                  title: (
                    <span>
                      <span className="text-muted-foreground">{weekday(r.date)}</span> {ddmm(r.date)}
                    </span>
                  ),
                  metrics: dayMetrics(dayTotals(r)),
                })),
              ]}
            />
            {moreDays ? <div className="flex justify-center border-t border-border py-1">{moreDays}</div> : null}
          </div>
        </details>
      ) : (
        <Section title={t("daily")}>
          <DataTable<DayRow>
            rowKey="date"
            loading={pending || !report}
            dataSource={shownDays}
            pageSize={0}
            columns={[
              {
                key: "date",
                title: t("date"),
                dataIndex: "date",
                fixed: "left",
                render: (d: string) => (
                  <span className="whitespace-nowrap">
                    <span className="text-muted-foreground">{weekday(d)}</span> {ddmm(d)}
                  </span>
                ),
              },
              ...DAY_METRICS.map((m) => ({
                key: m,
                title: t(`metric.${m}`),
                align: "right" as const,
                render: (_: unknown, r: DayRow) => dayCell(m, dayTotals(r)),
              })),
            ]}
            summary={() =>
              cur ? (
                <Table.Summary>
                  <Table.Summary.Row className="bg-muted/50 font-semibold">
                    <Table.Summary.Cell index={0}>{t("total")}</Table.Summary.Cell>
                    {DAY_METRICS.map((m, i) => (
                      <Table.Summary.Cell key={m} index={i + 1} align="right">{dayCell(m, cur)}</Table.Summary.Cell>
                    ))}
                  </Table.Summary.Row>
                </Table.Summary>
              ) : null
            }
          />
          {moreDays}
        </Section>
      )}

      {report?.telesales ? <TelesalesSummary {...report.telesales} loading={pending} currency={shown} /> : null}

      {/* Hoa hồng Sales = 0,5% tiền thực thu của thẻ (cọc trừ vào thẻ + các lần thu − hoàn), theo Sales của thẻ. */}
      <Section title={t("salesCommission", { rate: SALES_RATE * 100 })}>
        {report?.salesError ? <Alert type="error" showIcon title={report.salesError} /> : null}
        {report?.salesTeam ? (
          <SalesTeamTable data={report.salesTeam} loading={pending} currency={shown} />
        ) : mobile ? (
          <MetricList className="surface overflow-hidden [&_dl]:grid-cols-2 [&_dd]:text-[clamp(12px,3.5vw,14px)]" loading={pending || !report} empty={t("salesEmpty")}
            rows={[
              ...sales.map((r) => ({ key: r.seller, title: staffLabel(r.profile, 22), metrics: salesMetrics(r) })),
              ...(sales.length > 1 ? [{ key: "total", title: t("total"), strong: true, metrics: salesMetrics({
                collected: sales.reduce((sum, r) => sum + r.collected, 0),
                commission: sales.reduce((sum, r) => sum + r.commission, 0),
              }) }] : []),
            ]} />
        ) : (
          <DataTable<NonNullable<Report["sales"]>[number]>
            rowKey="seller"
            loading={pending || !report}
            dataSource={sales}
            pageSize={0}
            empty={t("salesEmpty")}
            columns={[
              { key: "seller", title: t("seller"), render: (_, r) => staffLabel(r.profile, 22) },
              { key: "collected", title: t("collected"), align: "right", render: (_, r) =>
                <span className="tabular-nums">{money(r.collected)}</span> },
              { key: "commission", title: t("commission"), align: "right", render: (_, r) =>
                <span className="font-medium tabular-nums">{money(r.commission)}</span> },
            ]}
            summary={(data) => data.length > 1 ? (
              <Table.Summary>
                <Table.Summary.Row className="bg-muted/50 font-semibold">
                  <Table.Summary.Cell index={0}>{t("total")}</Table.Summary.Cell>
                  <Table.Summary.Cell index={1} align="right">
                    <span className="tabular-nums">{money(data.reduce((s, r) => s + r.collected, 0))}</span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={2} align="right">
                    <span className="tabular-nums">{money(data.reduce((s, r) => s + r.commission, 0))}</span>
                  </Table.Summary.Cell>
                </Table.Summary.Row>
              </Table.Summary>
            ) : null}
          />
        )}
      </Section>

      {report?.masterError ? <Alert type="error" showIcon title={report.masterError} /> : null}
      {report?.master ? <MasterTable data={report.master} loading={pending} currency={shown} /> : null}
    </>
  );
}

/** Biểu đồ cột theo ngày bằng CSS (không thêm thư viện chart). */
function TrendBars({
  rows,
  value,
  label,
  tick,
}: {
  rows: DayRow[];
  value: (r: DayRow) => number | null;
  label: (r: DayRow) => string;
  tick: (d: string) => string;
}) {
  const t = useTranslations("reports");
  const mobile = useIsMobile();
  const values = rows.map(value);
  const max = Math.max(0, ...values.map((v) => v ?? 0));
  if (!rows.length || values.every((v) => v == null))
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("noData")} />;

  // Nhãn trục: tối đa ~8 mốc để không chồng chữ.
  const step = Math.ceil(rows.length / (mobile ? 7 : 8));
  return (
    <div className="flex flex-col gap-1">
      <div className="flex h-44 items-end pt-5 md:h-56 gap-0.5 border-b border-border sm:gap-1">
        {rows.map((r, i) => {
          const v = values[i] ?? 0;
          return (
            <Tooltip key={r.date} title={label(r)}>
              <div className="group flex h-full min-w-0 flex-1 items-end">
                <div
                  className="relative w-full rounded-t-sm bg-primary/70 transition-[height] duration-500 group-hover:bg-primary"
                  style={{ height: max ? `${Math.max((v / max) * 100, v ? 2 : 0)}%` : 0 }}
                >
                  {rows.length <= (mobile ? 7 : 14) && values[i] != null && v < 10000 ? (
                    <span className="absolute bottom-full left-1/2 -translate-x-1/2 pb-1 text-xs font-medium tabular-nums">{v}</span>
                  ) : null}
                </div>
              </div>
            </Tooltip>
          );
        })}
      </div>
      <div className="flex gap-0.5 sm:gap-1">
        {rows.map((r, i) => (
          <span key={r.date} className="min-w-0 flex-1 overflow-visible text-center text-[10px] whitespace-nowrap text-muted-foreground">
            {i % step === 0 ? tick(r.date) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
