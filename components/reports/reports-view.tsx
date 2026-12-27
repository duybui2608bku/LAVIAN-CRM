"use client";

import * as React from "react";
import { Alert, Button, Segmented, Table, Tooltip } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  CalendarCheck,
  CalendarX2,
  CircleCheck,
  ChevronDown,
  Filter,
  HandCoins,
  Info,
  MessageCircle,
  Percent,
  UserPlus,
  ReceiptText,
  ShoppingBag,
  UserX,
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
import { initialRange, todayYmd } from "@/components/common/date-range-filter";
import { TelesalesSummary } from "@/components/reports/telesales-report-view";
import { SalesTeamTable } from "@/components/reports/sales-report-view";
import { MasterTable } from "@/components/reports/master-report-view";
import { CountShare } from "@/components/reports/count-share";
import { ReportBreakdown } from "@/components/reports/report-breakdown";
import { FunnelChart } from "@/components/reports/telesales-charts";
import { ReportToolbar } from "@/components/reports/report-toolbar";
import { TrendSection } from "@/components/reports/trend-section";
import { formatPct } from "@/lib/percent";
import { presetRange, type DatePreset } from "@/lib/date-presets";
import { convertMoney, formatCompactFromIdr, formatFromIdr, IDR_CURRENCY, reportCurrency } from "@/lib/currency";
import {
  AD_MONEY,
  change,
  dayCount,
  FUNNEL,
  IDR_MONEY,
  LOWER_IS_BETTER,
  METRICS,
  ratio,
  REPORT_SOURCES,
  totals,
  trendRange,
  type DayRow,
  type Metric,
  type ReportSource,
  type Totals,
} from "@/lib/reports";
import { cn } from "@/lib/utils";

/** Màu biểu tượng theo bộ phận: Telesales xanh dương, Marketing tím, Sales xanh lá. */
const TEAMS = {
  tele: { name: "Telesales", tone: "info" },
  marketing: { name: "Marketing", tone: "primary" },
  sales: { name: "Sales", tone: "success" },
} as const satisfies Record<string, { name: string; tone: IconTone }>;

/** Ô số theo thứ tự hiện: `of` = tỉ lệ so với chỉ số nào, đứng cạnh số chính (khoá `reports.hint`), `sub` = chỉ số phụ dưới số chính. */
type Stat = { metric: Metric; team: keyof typeof TEAMS; icon: React.ElementType; of?: "messages" | "bookings" | "arrivals"; sub?: Metric };
const STATS: readonly Stat[] = [
  { metric: "messages", team: "tele", icon: MessageCircle },
  { metric: "data", team: "tele", icon: UserPlus, of: "messages" },
  { metric: "bookings", team: "tele", icon: CalendarCheck, of: "messages" },
  { metric: "deposits", team: "tele", icon: HandCoins, of: "bookings" },
  { metric: "arrivals", team: "tele", icon: CircleCheck, sub: "arrivedSameDay" },
  { metric: "purchases", team: "sales", icon: ShoppingBag, of: "arrivals" },
  { metric: "cancelled", team: "sales", icon: CalendarX2, of: "bookings" },
  { metric: "noShows", team: "sales", icon: UserX, of: "bookings" },
  { metric: "spend", team: "marketing", icon: Wallet },
  // Chi phí mỗi bước dùng lại biểu tượng của bước đó, khác màu.
  { metric: "costPerMessage", team: "marketing", icon: MessageCircle },
  { metric: "costPerBooking", team: "marketing", icon: CalendarCheck },
  { metric: "costPerArrival", team: "marketing", icon: CircleCheck },
  { metric: "costPerPurchase", team: "marketing", icon: ShoppingBag },
  { metric: "revenue", team: "sales", icon: ReceiptText, sub: "avgOrder" },
  { metric: "collected", team: "sales", icon: Banknote },
  { metric: "adsPct", team: "sales", icon: Percent },
];

const FB_METRICS: ReadonlySet<Metric> = new Set(["spend", "messages", "costPerMessage", "costPerBooking", "costPerArrival", "costPerPurchase", "adsPct"]);

/** Chi tiết từng ngày: số dòng hiện sẵn, còn lại sau nút "Xem thêm". */
const DAYS_SHOWN = 7;
/** Biểu đồ Theo ngày dài hơn số ngày này → phễu và biểu đồ tròn thu nhỏ, nhường chỗ cho cột. */
const WIDE_TREND_DAYS = 14;

/** Bảng Chi tiết từng ngày: cột kèm tỉ lệ so với Tin nhắn. */
const OF_MESSAGES: ReadonlySet<Metric> = new Set(["data", "bookings", "deposits", "arrivals", "purchases"]);

/** Cột bảng Chi tiết từng ngày; %Ads đứng cuối, sau Thực thu. */
const STAT_ONLY: readonly Metric[] = ["costPerBooking", "costPerArrival", "costPerPurchase", "avgOrder", "arrivedSameDay", "cancelled", "noShows"];
const DAY_METRICS: Metric[] = [...METRICS.filter((m) => !STAT_ONLY.includes(m) && m !== "adsPct"), "adsPct"];

export function ReportsView() {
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
  const fmt = (m: Metric, v: number | null, adCurrency = currency): string => {
    if (v == null) return "—";
    if (m === "adsPct") return pct(v);
    if (IDR_MONEY.has(m)) return money(v);
    if (AD_MONEY.has(m)) {
      const idr = convertMoney(v, adCurrency, IDR_CURRENCY);
      return idr != null ? money(idr) : new Intl.NumberFormat(
        locale,
        adCurrency ? { style: "currency", currency: adCurrency, maximumFractionDigits: 0 } : { maximumFractionDigits: 0 },
      ).format(Math.round(v));
    }
    return v.toLocaleString(locale);
  };
  /** Số tiền dài trong ô quá hẹp thì viết gọn để không bị cắt; rê chuột vẫn thấy số đầy đủ. */
  const moneyStat = (m: Metric, v: number | null) => {
    const full = fmt(m, v);
    const idr = IDR_MONEY.has(m) ? v : convertMoney(v, currency, IDR_CURRENCY);
    if (idr == null || full.length <= 13) return full;
    return <>
      <span className="@max-[110px]:hidden">{full}</span>
      <span className="hidden text-[14px] @max-[110px]:inline">{formatCompactFromIdr(idr, locale)}</span>
    </>;
  };
  const pct = (v: number | null) =>
    v == null ? "—" : formatPct(v, locale);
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
  const trend = trendTab ? presetRange(trendTab, todayYmd()) : trendRange(range.from, to);
  const wideTrend = dayCount(trend.from, trend.to) > WIDE_TREND_DAYS;
  const errorOf = (m: Metric) => ((FB_METRICS.has(m) ? report?.errors.fb : null) ?? report?.errors.db);

  const sales = report?.sales ?? [];
  const salesMetrics = (row: { collected: number }) => [
    { label: t("collected"), value: money(row.collected) },
  ];
  const dayCell = (m: Metric, v: Totals) => {
    const share = shareOf(m, v);
    return <CountShare value={fmt(m, v[m])} share={share == null ? null : pct(share)} />;
  };
  const dayMetrics = (v: Totals) => DAY_METRICS.map((m) => {
    const share = shareOf(m, v);
    return { label: t(`metric.${m}`), value: fmt(m, v[m]), sub: share == null ? undefined : `- ${pct(share)}` };
  });
  /** Mũi tên tăng / giảm so với kỳ trước; thiếu số → null. */
  const deltaOf = (m: Metric) => {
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
        {pct(Math.abs(delta))}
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
      <ReportToolbar range={{ from: range.from, to }} onRangeChange={(r) => { setRange(r); setAllDays(false); setTrendTab(null); }}
        pending={pending} onReload={() => { load(); setReloads((n) => n + 1); }}>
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

      {/* 16 ô, mỗi hàng 5 + 3: Telesales + Sales, rồi Marketing + Sales. iPad để dọc 4 ô, điện thoại 2 ô mỗi hàng. */}
      <div className="@container">
        <div
          className={cn(
            "fade-load grid grid-cols-2 gap-3 @min-[700px]:grid-cols-4 @min-[840px]:grid-cols-8 compact:gap-2 [&>.surface]:@container [&>.surface>p:last-child]:mt-auto [&_p.truncate]:whitespace-normal [&_.truncate.tabular-nums]:whitespace-normal",
            pending && report && "is-loading",
          )}
        >
          {STATS.map(({ metric: m, team, icon, of, sub }) => {
            const value = cur?.[m] ?? null;
            const share = of ? ratio(value, cur?.[of] ?? null) : null;
            const subValue = sub ? (cur?.[sub] ?? null) : null;
            const isMoney = AD_MONEY.has(m) || IDR_MONEY.has(m);
            return (
              <StatCard
                key={m}
                label={<span title={TEAMS[team].name}>{t(`metric.${m}`)}</span>}
                icon={icon}
                iconTone={TEAMS[team].tone}
                loading={!report}
                value={
                  value == null && errorOf(m) ? (
                    <Tooltip title={errorOf(m)}>
                      <span className="text-muted-foreground">—</span>
                    </Tooltip>
                  ) : (
                    // Tỉ lệ đứng cạnh số; ô hẹp không đủ chỗ thì tự xuống dòng.
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className={isMoney ? "text-[clamp(12px,11cqw,1em)]" : undefined} title={fmt(m, value)}>{isMoney ? moneyStat(m, value) : fmt(m, value)}</span>
                      {of && share != null ? <span className="text-xs font-normal tracking-normal text-muted-foreground">{t(`hint.${of}`, { pct: pct(share) })}</span> : null}
                    </span>
                  )
                }
                hint={
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    {sub && subValue != null ? <span>{t(`metric.${sub}`)}: <span className="tabular-nums">{fmt(sub, subValue)}</span></span> : null}
                    {deltaOf(m)}
                  </span>
                }
              />
            );
          })}
        </div>
      </div>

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

      {/* Công tour và Chưa xác nhận chỉ xem ở Báo cáo Master. */}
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
    </>
  );
}
