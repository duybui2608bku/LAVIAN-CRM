"use client";

import * as React from "react";
import { Alert, Button, Segmented, Table, Tooltip, type TableProps } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  CalendarX2,
  Filter,
  MessageCircle,
  PieChart,
  TrendingUp,
  UserCheck,
  UserPlus,
  UsersRound,
} from "lucide-react";

import { getTelesalesReport, type TelesalesReport } from "@/app/(app)/reports/telesales/actions";
import type { TelesalesDataResponse } from "@/app/api/telesales-data/route";
import { initialRange } from "@/components/common/date-range-filter";
import { MetricList } from "@/components/common/metric-list";
import { Section } from "@/components/common/section";
import { StatCard, type IconTone } from "@/components/common/stat-card";
import { useSheetData } from "@/components/common/sheet-data";
import { SHEET_ENABLED } from "@/lib/sheet-data";
import { UserAvatar } from "@/components/common/user-avatar";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { CountShare, VoucherCell } from "@/components/reports/count-share";
import { Donut } from "@/components/reports/donut";
import { RankBadge } from "@/components/reports/rank-badge";
import { ReportToolbar } from "@/components/reports/report-toolbar";
import { FunnelChart, TrendChart } from "@/components/reports/telesales-charts";
import type { ReportCurrency } from "@/lib/currency";
import { change, ratio, REPORT_SOURCES, type ReportSource } from "@/lib/reports";
import {
  BOOKING_SOURCES,
  bookingRank,
  hasActivity,
  staffTotals,
  comparableStaff,
  type BookingSource,
  type PeriodStats,
  type StaffCounts,
  type StaffPerf,
  type StaffRow,
  withData,
} from "@/lib/telesales-report";
import { cn } from "@/lib/utils";

// Màu theo nguồn (cố định, không theo hạng). Đã chạy validator: cần nhãn + số trực tiếp (có ở legend).
const SOURCE_COLOR: Record<BookingSource, string> = {
  instagrams: "var(--chart-5)",
  whatsapp: "var(--chart-3)",
  other: "var(--muted-foreground)",
};

type CardKey = "messages" | "bookings" | "newBookings" | "confirmed" | "arrived" | "arrivedSameDay" | "cancelled";
const CARDS: { key: CardKey; icon: React.ElementType; tone: IconTone; lowerIsBetter?: boolean }[] = [
  { key: "messages", icon: MessageCircle, tone: "info" },
  { key: "bookings", icon: CalendarPlus, tone: "primary" },
  { key: "newBookings", icon: UserPlus, tone: "primary" },
  { key: "confirmed", icon: CalendarCheck, tone: "success" },
  { key: "arrived", icon: UserCheck, tone: "success" },
  { key: "arrivedSameDay", icon: CalendarClock, tone: "success" },
  { key: "cancelled", icon: CalendarX2, tone: "warning", lowerIsBetter: true },
];

const cardValue = (s: PeriodStats, k: CardKey): number | null =>
  k === "cancelled" ? s.cancelled + s.rescheduled : s[k];

export function TelesalesReportView() {
  const t = useTranslations("telesales");
  const tr = useTranslations("reports");
  const locale = useLocale();
  const [range, setRange] = React.useState(() => initialRange("today"));
  // Mặc định theo switch "Hiện dữ liệu sheet cũ", như trang Báo cáo.
  const [source, setSource] = React.useState<ReportSource>(useSheetData().show ? "all" : "crm");
  const [report, setReport] = React.useState<TelesalesReport | null>(null);
  const [pending, startTransition] = React.useTransition();
  const requestId = React.useRef(0);

  const load = React.useCallback(() => {
    const current = ++requestId.current;
    startTransition(async () => {
      const next = await getTelesalesReport(range.from, range.to, source);
      if (current === requestId.current) setReport(next);
    });
  }, [range, source]);
  React.useEffect(load, [load]);

  // Không có dữ liệu (nguồn lỗi, chia cho 0...) → "-".
  const num = (v: number | null) => (v == null ? "-" : v.toLocaleString(locale));
  const pct = (v: number | null) =>
    v == null ? "-" : `${(v * 100).toLocaleString(locale, { maximumFractionDigits: 1 })}%`;

  const data = report?.data ?? null;
  const cur = data?.cur;
  const prev = data?.prev;

  return (
    <>
      <ReportToolbar range={range} onRangeChange={setRange} pending={pending} onReload={load}>
        {SHEET_ENABLED && <Segmented<ReportSource> aria-label={tr("dataSource")} value={source} onChange={setSource}
          options={REPORT_SOURCES.map((s) => ({ value: s, label: tr(`dataSources.${s}`) }))} />}
      </ReportToolbar>

      {report?.hidden ? (
        <Alert type="info" showIcon title={t("hidden", { n: report.hidden.toLocaleString(locale) })}
          action={<Button size="small" onClick={() => setSource("all")}>{tr("showAllSources")}</Button>} />
      ) : null}

      {report?.error ? <Alert type="error" showIcon title={report.error} /> : null}
      {report?.errors.fb ? (
        <Alert
          type="warning"
          showIcon
          title={t("sourceError")}
          description={`Facebook Ads: ${report.errors.fb}`}
        />
      ) : null}

      <div className={cn("fade-load flex flex-col gap-4", pending && report && "is-loading")}>
        {/* 7 thẻ số liệu: thẻ cuối rộng 2 ô để hàng không hở; màn rất rộng thì 1 hàng */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 min-[112.5rem]:grid-cols-7 max-[112.5rem]:[&>*:last-child]:col-span-2">
          {CARDS.map(({ key, icon, tone, lowerIsBetter }) => {
            const value = cur ? cardValue(cur, key) : null;
            const delta = cur && prev ? change(value, cardValue(prev, key)) : null;
            const good = delta == null || delta === 0 ? null : lowerIsBetter ? delta < 0 : delta > 0;
            return (
              <StatCard
                key={key}
                label={t(`card.${key}`)}
                icon={icon}
                iconTone={tone}
                loading={!report}
                value={num(value)}
                hint={
                  delta != null ? (
                    <span
                      className={cn("inline-flex items-center gap-0.5 font-medium tabular-nums", good ? "text-success" : "text-destructive")}
                      title={t("hint.previous", { value: num(prev ? cardValue(prev, key) : null) })}
                    >
                      {delta > 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
                      {pct(Math.abs(delta))}
                    </span>
                  ) : null
                }
              />
            );
          })}
        </div>

        {/* Phễu · Xu hướng — 2 : 8 */}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,8fr)]">
          <Section className="surface p-4" icon={Filter} title={t("funnel")}>
            {!report ? (
              <ChartSkeleton />
            ) : (
              <FunnelChart
                ariaLabel={t("funnel")}
                steps={(["messages", "bookings", "confirmed", "arrived"] as const).map((k) => {
                  const v = cur ? cur[k] : null;
                  const share = ratio(v, cur?.messages ?? null);
                  return { label: t(`card.${k}`), value: num(v), detail: share == null ? undefined : pct(share) };
                })}
              />
            )}
          </Section>
          <Section className="surface p-4" icon={TrendingUp} title={t("trend")}>
            {!data ? (
              <ChartSkeleton />
            ) : (
              <TrendChart
                ariaLabel={t("trend")}
                labels={data.days.map((d) => dayjs(d.date).format("DD/MM"))}
                series={[
                  { label: t("card.newBookings"), data: data.days.map((d) => d.newBookings) },
                  { label: t("card.arrived"), data: data.days.map((d) => d.arrived) },
                ]}
              />
            )}
          </Section>
        </div>

        {/* Hiệu suất NV · Nguồn */}
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
          <Section className="surface p-4" icon={UsersRound} title={t("staffTitle")}>
            <StaffTable staff={data?.staff ?? []} period={data ? report!.period : undefined} loading={!report} num={num} pct={pct} />
          </Section>
          <Section className="surface p-4" icon={PieChart} title={t("sources")}>
            <Donut ariaLabel={t("sources")} label={t("card.bookings")}
              slices={data && BOOKING_SOURCES.map((s) => ({ key: s, label: t(`source.${s}`), value: data.sources[s], color: SOURCE_COLOR[s] }))} />
          </Section>
        </div>
      </div>
    </>
  );
}

function ChartSkeleton() {
  return <div className="h-60 animate-pulse rounded-lg bg-muted/60" />;
}

export function TelesalesSummary({ staff, period, loading, error, currency }: {
  staff: StaffPerf[];
  period: Period;
  loading: boolean;
  error?: string;
  currency: ReportCurrency;
}) {
  const t = useTranslations("telesales");
  const locale = useLocale();
  return (
    <Section className="surface p-4" icon={UsersRound} title={t("staffTitle")}>
      {error ? <Alert type="error" showIcon title={error} /> : (
        <StaffTable staff={staff} period={period} loading={loading} overview currency={currency}
          num={(v) => v == null ? "—" : v.toLocaleString(locale)}
          pct={(v) => v == null ? "—" : v.toLocaleString(locale, { style: "percent", maximumFractionDigits: 1 })} />
      )}
    </Section>
  );
}

type Period = { from: string; to: string };

/** Data theo tag tên SMAX của kỳ, tải sau báo cáo; `null` = đang tải. `period` là object mới ở mỗi lần tải báo cáo → bấm Làm mới thì tải lại. */
function useStaffData(period: Period | undefined): TelesalesDataResponse | null {
  const [state, setState] = React.useState<{ period: Period; res: TelesalesDataResponse } | null>(null);
  React.useEffect(() => {
    if (!period) return;
    const ctrl = new AbortController();
    fetch(`/api/telesales-data?${new URLSearchParams(period)}`, { cache: "no-store", signal: ctrl.signal })
      .then(async (r) => ((await r.json().catch(() => null)) as TelesalesDataResponse | null) ?? { error: `HTTP ${r.status}` })
      .catch((e: Error) => ({ error: e.message }))
      .then((res) => {
        if (!ctrl.signal.aborted) setState({ period, res });
      });
    return () => ctrl.abort();
  }, [period]);
  return state && state.period === period ? state.res : null;
}

function StaffTable({
  overview = false,
  staff: people,
  period,
  loading,
  num,
  pct,
  currency = "IDR",
}: {
  /** Loại tiền hiển thị; số liệu gốc luôn là Rupiah. */
  currency?: ReportCurrency;
  overview?: boolean;
  staff: StaffPerf[];
  period?: Period;
  loading: boolean;
  num: (v: number | null) => string;
  pct: (v: number | null) => string;
}) {
  const t = useTranslations("telesales");
  const mobile = useIsMobile();
  const smax = useStaffData(period);
  const active = withData(people, smax?.data ?? null).filter(hasActivity);
  const staff = comparableStaff(active);
  if (overview) staff.sort((a, b) => b.bookings - a.bookings || b.arrived - a.arrived);
  const total = staffTotals(active); // gồm cả người bị ẩn vì số quá nhỏ, khớp các ô số
  /** Tỉ lệ dạng chữ; không chia được → null (chỉ hiện số). */
  const share = (a: number, b: number | null) => {
    const v = ratio(a, b);
    return v == null ? null : pct(v);
  };
  // Hạng theo lượt đặt lịch, bằng nhau thì cùng hạng; bấm sắp xếp cột khác thì hạng giữ nguyên. Chưa có lịch nào thì không xếp hạng.
  const badge = (r: StaffRow) =>
    !overview ? null : r.bookings ? <RankBadge rank={bookingRank(staff, r.bookings)} /> : <span className="w-6 shrink-0" />;

  /** Khách đến / Tổng Booking. */
  const showUp = (r: StaffCounts) => <CountShare value={num(r.arrived)} share={share(r.arrived, r.bookings)} />;

  const showVoucher = people.some((s) => s.discount != null);
  const voucher = (r: Pick<StaffPerf, "vouchers" | "discount">) => <VoucherCell discount={r.discount ?? 0} cards={num(r.vouchers)} currency={currency} />;

  /** Ô lấy từ SMAX: đang tải → vệt xám; không có số → "-" kèm lý do. */
  const smaxCell = (data: number | null, text: string) =>
    !smax ? (
      <span className="inline-block h-3 w-8 animate-pulse rounded bg-muted align-middle" />
    ) : data == null ? (
      <Tooltip title={smax.error ?? t("noTag")}>
        <span className="cursor-help text-muted-foreground">-</span>
      </Tooltip>
    ) : (
      <span className="tabular-nums">{text}</span>
    );
  const smaxError = smax?.error ? <Alert className="mt-3" type="warning" showIcon title={t("smaxUnavailable")} description={smax.error} /> : null;

  if (mobile) {
    // `dataBookings` / `dataOldBookings` / `dataArrived`: booking mới / cũ / khách đến dùng cho tỉ lệ (dòng Tổng chỉ tính NV có tag SMAX — giống bảng desktop).
    const card = (r: StaffCounts & Pick<StaffRow, "data" | "vouchers" | "discount">, key: string, title: React.ReactNode, strong = false, dataBookings = r.newBookings, dataOldBookings = r.bookings - r.newBookings, dataArrived = r.arrived) => ({
      key,
      title,
      strong,
      metrics: [
        { label: t("col.data"), value: smaxCell(r.data, num(r.data)) },
        { label: t("col.bookings"), value: num(r.bookings) },
        { label: t("card.newBookings"), value: <CountShare value={num(r.newBookings)} share={share(dataBookings, r.data)} /> },
        { label: t("col.oldBookings"), value: <CountShare value={num(r.bookings - r.newBookings)} share={share(dataOldBookings, r.data)} /> },
        { label: t("col.showUp"), value: showUp(r) },
        { label: t("col.arrivedData"), value: smaxCell(r.data, pct(ratio(dataArrived, r.data))) },
        { label: t("card.arrivedSameDay"), value: num(r.arrivedSameDay) },
        ...(showVoucher ? [{ label: t("col.voucher"), value: voucher(r) }] : []),
      ],
    });
    return (
      <>
        <MetricList
          className={overview ? "-mx-4 [&_dl]:grid-cols-2" : "-mx-4"}
          loading={loading}
          empty={t("noStaff")}
          rows={[
            ...staff.map((r) =>
              card(
                r,
                r.id,
                <span className="flex min-w-0 items-center gap-2">
                  {badge(r)}
                  <UserAvatar src={r.avatar_url} size={22} />
                  <span className="truncate">{r.name || "-"}</span>
                </span>,
              ),
            ),
            ...(staff.length ? [card(total, "__total", t("total"), true, total.dataBookings, total.dataOldBookings, total.dataArrived)] : []),
          ]}
        />
        {smaxError}
      </>
    );
  }

  const columns: TableProps<StaffRow>["columns"] = [
    {
      key: "name",
      title: t("col.staff"),
      fixed: "left",
      render: (_, r) => (
        <span className="flex items-center gap-2 whitespace-nowrap">
          {badge(r)}
          <UserAvatar src={r.avatar_url} size={22} />
          <span className="font-medium">{r.name || "-"}</span>
        </span>
      ),
    },
    { key: "data", title: t("col.data"), align: "right", sorter: overview ? (a, b) => (a.data ?? -1) - (b.data ?? -1) : undefined, render: (_, r) => smaxCell(r.data, num(r.data)) },
    {
      key: "bookings", title: t("col.bookings"), align: "right",
      sorter: overview ? (a, b) => a.bookings - b.bookings : undefined,
      render: (_, r) => <span className={cn("tabular-nums", overview && "font-semibold")}>{num(r.bookings)}</span>,
    },
    { key: "newBookings", title: t("card.newBookings"), align: "right", sorter: overview ? (a, b) => a.newBookings - b.newBookings : undefined, render: (_, r) => <CountShare value={num(r.newBookings)} share={share(r.newBookings, r.data)} /> },
    { key: "oldBookings", title: t("col.oldBookings"), align: "right", sorter: overview ? (a, b) => (a.bookings - a.newBookings) - (b.bookings - b.newBookings) : undefined, render: (_, r) => <CountShare value={num(r.bookings - r.newBookings)} share={share(r.bookings - r.newBookings, r.data)} /> },
    { key: "showUp", sorter: overview ? (a, b) => a.arrived - b.arrived : undefined, title: t("col.showUp"), align: "right", render: (_, r) => showUp(r) },
    { key: "arrivedData", title: t("col.arrivedData"), align: "right", sorter: overview ? (a, b) => (ratio(a.arrived, a.data) ?? -1) - (ratio(b.arrived, b.data) ?? -1) : undefined, render: (_, r) => smaxCell(r.data, pct(ratio(r.arrived, r.data))) },
    { key: "arrivedSameDay", title: t("card.arrivedSameDay"), align: "right", sorter: overview ? (a, b) => a.arrivedSameDay - b.arrivedSameDay : undefined, render: (_, r) => <span className="tabular-nums">{num(r.arrivedSameDay)}</span> },
    ...(showVoucher ? [{ key: "voucher", title: t("col.voucher"), align: "right" as const, sorter: overview ? (a: StaffRow, b: StaffRow) => (a.discount ?? 0) - (b.discount ?? 0) : undefined, render: (_: unknown, r: StaffRow) => voucher(r) }] : []),
  ];

  return (
    <>
      <Table<StaffRow>
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={staff}
        pagination={false}
        scroll={{ x: "max-content" }}
        locale={{ emptyText: t("noStaff") }}
        summary={() =>
          staff.length ? (
            <Table.Summary.Row className="bg-muted/40 font-semibold">
              <Table.Summary.Cell index={0}>{t("total")}</Table.Summary.Cell>
              <Table.Summary.Cell index={1} align="right">{smaxCell(total.data, num(total.data))}</Table.Summary.Cell>
              <Table.Summary.Cell index={2} align="right">
                <span className="tabular-nums">{num(total.bookings)}</span>
              </Table.Summary.Cell>
              <Table.Summary.Cell index={3} align="right">
                <CountShare value={num(total.newBookings)} share={share(total.dataBookings, total.data)} />
              </Table.Summary.Cell>
              <Table.Summary.Cell index={4} align="right">
                <CountShare value={num(total.bookings - total.newBookings)} share={share(total.dataOldBookings, total.data)} />
              </Table.Summary.Cell>
              <Table.Summary.Cell index={5} align="right">
                {showUp(total)}
              </Table.Summary.Cell>
              <Table.Summary.Cell index={6} align="right">
                {smaxCell(total.data, pct(ratio(total.dataArrived, total.data)))}
              </Table.Summary.Cell>
              <Table.Summary.Cell index={7} align="right">
                <span className="tabular-nums">{num(total.arrivedSameDay)}</span>
              </Table.Summary.Cell>
              {showVoucher ? <Table.Summary.Cell index={8} align="right">{voucher(total)}</Table.Summary.Cell> : null}
            </Table.Summary.Row>
          ) : null
        }
      />
      {smaxError}
    </>
  );
}
