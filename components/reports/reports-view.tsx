"use client";

import * as React from "react";
import { Alert, Button, Segmented, Table, Tooltip } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import { Filter, Info } from "lucide-react";

import { getReport, type Report } from "@/app/(app)/reports/actions";
import { useCurrency } from "@/components/common/currency";
import { useSheetData } from "@/components/common/sheet-data";
import { SHEET_ENABLED } from "@/lib/sheet-data";
import { DataTable } from "@/components/common/data-table";
import { MetricList } from "@/components/common/metric-list";
import { staffLabel } from "@/components/common/user-avatar";
import { Section } from "@/components/common/section";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { initialRange, todayYmd } from "@/components/common/date-range-filter";
import { TelesalesSummary } from "@/components/reports/telesales-report-view";
import { SalesTeamTable } from "@/components/reports/sales-report-view";
import { MasterTable } from "@/components/reports/master-report-view";
import { DailySection } from "@/components/reports/daily-section";
import { ReportBreakdown } from "@/components/reports/report-breakdown";
import { FunnelChart } from "@/components/reports/telesales-charts";
import { ReportToolbar } from "@/components/reports/report-toolbar";
import { KpiDrawer } from "@/components/reports/kpi-drawer";
import { MonthGoal, ReportOverview } from "@/components/reports/report-overview";
import { TrendSection } from "@/components/reports/trend-section";
import { monthOf, statsOf } from "@/lib/report-kpi";
import { formatPct } from "@/lib/percent";
import { presetRange, type DatePreset } from "@/lib/date-presets";
import { formatAdMoney, formatFromIdr } from "@/lib/currency";
import {
  AD_MONEY,
  dayCount,
  FUNNEL,
  IDR_MONEY,
  ratio,
  REPORT_SOURCES,
  totals,
  trendRange,
  type Metric,
  type ReportSource,
} from "@/lib/reports";
import { cn } from "@/lib/utils";

/** Biểu đồ Theo ngày dài hơn số ngày này → phễu và biểu đồ tròn thu nhỏ, nhường chỗ cho cột. */
const WIDE_TREND_DAYS = 14;

export function ReportsView({ canEditKpi }: { canEditKpi: boolean }) {
  const t = useTranslations("reports");
  const ts = useTranslations("salesReport");
  const locale = useLocale();
  const mobile = useIsMobile();
  const [range, setRange] = React.useState(() => initialRange("today"));
  // Mặc định theo switch "Hiện dữ liệu sheet cũ": bật → Tất cả, tắt → chỉ CRM.
  const [source, setSource] = React.useState<ReportSource>(useSheetData().show ? "all" : "crm");
  const [report, setReport] = React.useState<Report | null>(null);
  const [pending, startTransition] = React.useTransition();
  const [trendTab, setTrendTab] = React.useState<DatePreset | null>("last7");
  const [reloads, setReloads] = React.useState(0);
  const [editing, setEditing] = React.useState(false);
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
  // Cả trang dùng 1 loại tiền chọn ở header; tiền quảng cáo lạ (không có tỷ giá) thì giữ nguyên gốc.
  const shown = useCurrency();
  const money = (idr: number) => formatFromIdr(idr, shown);
  const fmt = (m: Metric, v: number | null, adCurrency = currency): string => {
    if (v == null) return "—";
    if (m === "adsPct") return pct(v);
    if (IDR_MONEY.has(m)) return money(v);
    if (AD_MONEY.has(m)) return formatAdMoney(v, adCurrency, locale, shown);
    return v.toLocaleString(locale);
  };
  const pct = (v: number | null) =>
    v == null ? "—" : formatPct(v, locale);
  const ddmm = (d: string) => dayjs(d).format("DD/MM");
  const weekday = (d: string) =>
    new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

  // ---- Chia kỳ hiện tại / kỳ trước ----
  const to = range.to || range.from;
  const rows = report?.rows.filter((r) => r.date >= range.from && r.date <= to) ?? [];
  const prevRows = report ? report.rows.filter((r) => r.date < range.from) : [];
  const cur = report ? totals(rows, currency, shown.rate) : null;
  const prev = report ? totals(prevRows, currency, shown.rate) : null;
  const trend = trendTab ? presetRange(trendTab, todayYmd()) : trendRange(range.from, to);
  const wideTrend = dayCount(trend.from, trend.to) > WIDE_TREND_DAYS;
  const sales = report?.sales ?? [];
  const salesMetrics = (row: { collected: number }) => [
    { label: t("collected"), value: money(row.collected) },
  ];

  return (
    <>
      <ReportToolbar range={{ from: range.from, to }} onRangeChange={(r) => { setRange(r); setTrendTab(null); }}
        pending={pending} onReload={() => { load(); setReloads((n) => n + 1); }}
        end={<MonthGoal report={report} pending={pending} onSetKpi={canEditKpi ? () => setEditing(true) : undefined} />}>
        {/* Nguồn: CRM / dữ liệu cũ import từ Google Sheet (khách, lịch hẹn, thẻ có sheet_ref). */}
        {SHEET_ENABLED && <Segmented<ReportSource> aria-label={t("dataSource")} value={source} onChange={setSource}
          options={REPORT_SOURCES.map((s) => ({ value: s, label: t(`dataSources.${s}`) }))} />}
      </ReportToolbar>

      {report?.error ? <Alert type="error" showIcon title={report.error} /> : null}
      {report && (report.errors.fb || report.errors.db || report.errors.kpi) ? (
        <Alert
          type="warning"
          showIcon
          title={t("sourceError")}
          description={[
            report.errors.fb && `Facebook Ads: ${report.errors.fb}`,
            report.errors.db && `CRM: ${report.errors.db}`,
            report.errors.kpi && `KPI: ${report.errors.kpi}`,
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

      <ReportOverview report={report} cur={cur && statsOf(cur)} prev={prev && statsOf(prev)} from={range.from} to={to} pending={pending} />
      {editing ? <KpiDrawer rows={report?.kpis ?? []} month={monthOf(to)} onClose={() => setEditing(false)} onSaved={load} /> : null}

      <div className={cn("grid gap-4 md:grid-cols-2", wideTrend
        ? "xl:grid-cols-[minmax(230px,2fr)_minmax(0,8fr)_minmax(230px,2fr)]"
        : "xl:grid-cols-[minmax(0,3fr)_minmax(0,6fr)_minmax(0,3fr)]")}>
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
            steps={FUNNEL.map((m) => {
              const value = cur?.[m] ?? null;
              const rate = ratio(value, cur?.messages ?? null);
              return { label: t(`metric.${m}`), value: fmt(m, value), detail: rate == null ? undefined : pct(rate) };
            })}
          />
        </Section>

        <TrendSection report={report} pagePending={pending} range={{ from: range.from, to }} source={source} reloads={reloads}
          tab={trendTab} onTabChange={setTrendTab} format={fmt} dayLabel={(d) => `${weekday(d)} ${ddmm(d)}`} tick={ddmm} />
        <ReportBreakdown report={report} small={wideTrend} />
      </div>

      {report?.telesales ? <TelesalesSummary {...report.telesales} loading={pending} /> : null}

      {/* Hoa hồng Master chỉ xem ở Báo cáo Master. */}
      <Section title={ts("bySeller")}>
        {report?.salesError ? <Alert type="error" showIcon title={report.salesError} /> : null}
        {report?.salesTeam ? (
          <SalesTeamTable ranked data={report.salesTeam} loading={pending} />
        ) : mobile ? (
          <MetricList className="surface overflow-hidden [&_dl]:grid-cols-2 [&_dd]:text-[clamp(12px,3.5vw,14px)]" loading={pending || !report} empty={t("salesEmpty")}
            rows={[
              ...sales.map((r) => ({ key: r.seller, title: staffLabel(r.profile, 22), metrics: salesMetrics(r) })),
              ...(sales.length > 1 ? [{ key: "total", title: t("total"), strong: true, metrics: salesMetrics({
                collected: sales.reduce((sum, r) => sum + r.collected, 0),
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
            ]}
            summary={(data) => data.length > 1 ? (
              <Table.Summary>
                <Table.Summary.Row className="bg-muted/50 font-semibold">
                  <Table.Summary.Cell index={0}>{t("total")}</Table.Summary.Cell>
                  <Table.Summary.Cell index={1} align="right">
                    <span className="tabular-nums">{money(data.reduce((s, r) => s + r.collected, 0))}</span>
                  </Table.Summary.Cell>
                </Table.Summary.Row>
              </Table.Summary>
            ) : null}
          />
        )}
      </Section>

      {report?.masterError ? <Alert type="error" showIcon title={report.masterError} /> : null}
      {report?.master ? <MasterTable brief data={report.master} loading={pending} /> : null}

      <DailySection source={source} reloads={reloads} />
    </>
  );
}
