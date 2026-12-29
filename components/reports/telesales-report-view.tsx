"use client";

import * as React from "react";
import Link from "next/link";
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
import { useCan } from "@/components/common/permissions";
import { UserAvatar } from "@/components/common/user-avatar";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { CountShare } from "@/components/reports/count-share";
import { Donut } from "@/components/reports/donut";
import { Rank } from "@/components/reports/rank-badge";
import { ReportToolbar } from "@/components/reports/report-toolbar";
import { FunnelChart, TrendChart } from "@/components/reports/telesales-charts";
import { formatPct } from "@/lib/percent";
import { change, ratio, REPORT_SOURCES, type ReportSource } from "@/lib/reports";
import {
  BOOKING_SOURCES,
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
    v == null ? "-" : formatPct(v, locale);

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
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 min-[112.5rem]:grid-cols-7 max-[112.5rem]:[&>*:last-child]:col-span-2">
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

        {/* Phễu · Xu hướng · Nguồn */}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,5fr)] xl:grid-cols-[minmax(0,2fr)_minmax(0,5fr)_minmax(0,3fr)]">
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
          <Section className="surface p-4 lg:max-xl:col-span-2" icon={PieChart} title={t("sources")}>
            <Donut ariaLabel={t("sources")} label={t("card.bookings")}
              slices={data && BOOKING_SOURCES.map((s) => ({ key: s, label: t(`source.${s}`), value: data.sources[s], color: SOURCE_COLOR[s] }))} />
          </Section>
        </div>

        <Section className="surface p-4" icon={UsersRound} title={t("staffTitle")}>
          <StaffTable staff={data?.staff ?? []} period={data ? report!.period : undefined} loading={!report} num={num} pct={pct} />
        </Section>
      </div>
    </>
  );
}

function ChartSkeleton() {
  return <div className="h-60 animate-pulse rounded-lg bg-muted/60" />;
}

export function TelesalesSummary({ staff, period, loading, error }: {
  staff: StaffPerf[];
  period: Period;
  loading: boolean;
  error?: string;
}) {
  const t = useTranslations("telesales");
  const locale = useLocale();
  return (
    <Section className="surface p-4" icon={UsersRound} title={t("staffTitle")}>
      {error ? <Alert type="error" showIcon title={error} /> : (
        <StaffTable staff={staff} period={period} loading={loading} overview
          num={(v) => v == null ? "—" : v.toLocaleString(locale)}
          pct={(v) => v == null ? "—" : formatPct(v, locale)} />
      )}
    </Section>
  );
}

type Period = { from: string; to: string };

/** Vạch dọc ngăn các nhóm cột. */
const GROUP_LINE = "border-l! border-l-border!";
/**
 * Nền nhạt của từng nhóm cột: tiêu đề nhóm đậm nhất, rồi cột tổng, rồi cột thường. Phủ bằng background-image
 * để nền khi rê chuột và nền dòng Tổng vẫn hiện bên dưới.
 */
const TINT = {
  messages: { head: "from-info/20 to-info/20", strong: "from-info/12 to-info/12", cell: "from-info/5 to-info/5" },
  booking: { head: "from-success/20 to-success/20", strong: "from-success/12 to-success/12", cell: "from-success/5 to-success/5" },
  results: { head: "from-warning/20 to-warning/20", strong: "from-warning/12 to-warning/12", cell: "from-warning/5 to-warning/5" },
};
/** Số 0 trong bảng nhân viên (chủ dự án yêu cầu 26/12/2026). */
const ZERO = <span className="text-muted-foreground">-</span>;

/** Khách mới, khách cũ theo tag tên SMAX của kỳ, tải sau báo cáo; `null` = đang tải. `period` là object mới ở mỗi lần tải báo cáo → bấm Làm mới thì tải lại. */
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
}: {
  overview?: boolean;
  staff: StaffPerf[];
  period?: Period;
  loading: boolean;
  num: (v: number | null) => string;
  pct: (v: number | null) => string;
}) {
  const t = useTranslations("telesales");
  const tp = useTranslations("performance");
  const mobile = useIsMobile();
  const canOpen = useCan()("telesales.view");
  const smax = useStaffData(period);
  const active = withData(people, smax?.data ?? null).filter(hasActivity);
  const staff = comparableStaff(active);
  if (overview) staff.sort((a, b) => b.bookings - a.bookings || b.arrived - a.arrived);
  const total = staffTotals(active); // gồm cả người bị ẩn vì số quá nhỏ, khớp các ô số
  /** Ô số, tỉ lệ ở dòng dưới: số 0 → "-"; tỉ lệ `a / b` bằng 0 hoặc không chia được → chỉ hiện số. */
  const count = (value: number, a: number, b: number | null) => {
    if (!value) return ZERO;
    const v = ratio(a, b);
    return <CountShare value={num(value)} share={v ? pct(v) : null} />;
  };
  // Hạng theo lượt đặt lịch, bằng nhau thì cùng hạng; bấm sắp xếp cột khác thì hạng giữ nguyên. Chưa có lịch nào thì không xếp hạng.
  const badge = (r: StaffRow) =>
    overview ? <Rank values={staff.map((s) => s.bookings)} value={r.bookings} /> : null;

  /** Ô lấy từ SMAX: đang tải → vệt xám; không có số → "-" kèm lý do; số 0 → "-". Tỉ lệ chia `of` (Tổng tin nhắn). */
  const smaxCell = (value: number | null, of: number | null) =>
    !smax ? (
      <span className="inline-block h-3 w-8 animate-pulse rounded bg-muted align-middle" />
    ) : value == null ? (
      <Tooltip title={smax.error ?? t("noTag")}>
        <span className="cursor-help text-muted-foreground">-</span>
      </Tooltip>
    ) : count(value, value, of);
  const smaxError = smax?.error ? <Alert className="mt-3" type="warning" showIcon title={t("smaxUnavailable")} description={smax.error} /> : null;

  // Cột số của bảng theo nhóm, dùng chung cho dòng nhân viên, dòng Tổng và điện thoại. `n` = tử số khi chia cho tin nhắn SMAX
  // (dòng Tổng chỉ tính NV có tag SMAX). `strong` = cột tổng của nhóm.
  type Row = StaffCounts & Pick<StaffRow, "data" | "followUp">;
  type Cell = { key: string; title: string; strong?: boolean; sort: (r: Row) => number; render: (r: Row, n: StaffCounts) => React.ReactNode };
  const old = (r: StaffCounts) => r.bookings - r.newBookings;
  const messages = (r: Row) => (r.data == null ? null : r.data + (r.followUp ?? 0));
  const result = (key: "scheduled" | "arrived" | "cancelled" | "rescheduled" | "waiting", title: string, strong?: boolean): Cell =>
    ({ key, title, strong, sort: (r) => r[key], render: (r) => count(r[key], r[key], r.scheduled) });
  const groups: { key: keyof typeof TINT; title: string; cells: Cell[] }[] = [
    { key: "messages", title: t("group.messages"), cells: [
      { key: "data", title: t("col.data"), sort: (r) => r.data ?? -1, render: (r) => smaxCell(r.data, messages(r)) },
      { key: "followUp", title: t("col.followUp"), sort: (r) => r.followUp ?? -1, render: (r) => smaxCell(r.followUp, messages(r)) },
      { key: "allMessages", title: t("col.allMessages"), strong: true, sort: (r) => messages(r) ?? -1, render: (r) => smaxCell(messages(r), messages(r)) },
    ] },
    { key: "booking", title: t("group.booking"), cells: [
      { key: "newBookings", title: t("card.newBookings"), sort: (r) => r.newBookings, render: (r, n) => count(r.newBookings, n.newBookings, r.data) },
      { key: "oldBookings", title: t("col.oldBookings"), sort: old, render: (r, n) => count(old(r), old(n), r.followUp) },
      { key: "bookings", title: t("card.bookings"), strong: true, sort: (r) => r.bookings, render: (r, n) => count(r.bookings, n.bookings, messages(r)) },
    ] },
    { key: "results", title: t("group.results"), cells: [
      result("scheduled", tp("scheduled"), true),
      result("arrived", tp("outcome.arrived")),
      { key: "arrivedSameDay", title: t("card.arrivedSameDay"), sort: (r) => r.arrivedSameDay,
        render: (r, n) => count(r.arrivedSameDay, n.arrivedSameDay, r.data) },
      { key: "bought", title: tp("bought"), sort: (r) => r.bought, render: (r) => count(r.bought, r.bought, r.arrived) },
      result("cancelled", tp("outcome.cancelled")),
      result("rescheduled", tp("outcome.rescheduled")),
      result("waiting", tp("notArrived")),
    ] },
  ];
  const cellClass = (g: keyof typeof TINT, c: Cell, first: boolean) =>
    cn("bg-linear-to-r", c.strong ? TINT[g].strong : TINT[g].cell, first && GROUP_LINE, c.strong && "font-semibold!");
  const cells = groups.flatMap((g) => g.cells.map((c, i) => ({ ...c, className: cellClass(g.key, c, i === 0) })));
  const person = (r: StaffRow) => (
    <span className="flex min-w-0 items-center gap-2 whitespace-nowrap">
      {badge(r)}
      <UserAvatar src={r.avatar_url} size={22} />
      {canOpen && period
        ? <Link className="truncate font-medium hover:text-primary hover:underline" href={`/customers/performance?${new URLSearchParams({ staff: r.id, ...period })}`}>{r.name || "-"}</Link>
        : <span className="truncate font-medium">{r.name || "-"}</span>}
    </span>
  );

  if (mobile) {
    const metrics = (r: Row, n: StaffCounts) => cells.map((c) => ({ label: c.title, value: c.render(r, n) }));
    return (
      <>
        <MetricList
          className={overview ? "-mx-4 [&_dl]:grid-cols-2" : "-mx-4"}
          loading={loading}
          empty={t("noStaff")}
          rows={[
            ...staff.map((r) => ({ key: r.id, title: person(r), metrics: metrics(r, r) })),
            ...(staff.length ? [{ key: "__total", title: t("total"), strong: true, metrics: metrics(total, total.tagged) }] : []),
          ]}
        />
        {smaxError}
      </>
    );
  }

  const columns: TableProps<StaffRow>["columns"] = [
    { key: "name", title: t("col.staff"), fixed: "left", width: 180, render: (_, r) => person(r) },
    ...groups.map((g) => ({
      key: g.key, title: g.title, align: "center" as const, className: cn("bg-linear-to-r font-semibold!", TINT[g.key].head, GROUP_LINE),
      children: g.cells.map((c, i) => ({
        key: c.key, title: c.title, align: "right" as const, className: cellClass(g.key, c, i === 0),
        sorter: overview ? (a: StaffRow, b: StaffRow) => c.sort(a) - c.sort(b) : undefined,
        render: (_: unknown, r: StaffRow) => c.render(r, r),
      })),
    })),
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
        scroll={{ x: 1100 }}
        locale={{ emptyText: t("noStaff") }}
        summary={() =>
          staff.length ? (
            <Table.Summary.Row className="bg-muted/40 font-semibold">
              <Table.Summary.Cell index={0}>{t("total")}</Table.Summary.Cell>
              {cells.map((c, i) => <Table.Summary.Cell key={c.key} index={i + 1} align="right" className={c.className}>{c.render(total, total.tagged)}</Table.Summary.Cell>)}
            </Table.Summary.Row>
          ) : null
        }
      />
      {smaxError}
    </>
  );
}
