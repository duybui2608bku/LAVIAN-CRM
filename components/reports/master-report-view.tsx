"use client";

import * as React from "react";
import { Alert, Table, type TableProps } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import { ClipboardCheck, PieChart, ReceiptText, Sparkles, TrendingUp, UsersRound, Wallet } from "lucide-react";

import { getMasterReport } from "@/app/(app)/tour/report/actions";
import { DASH } from "@/components/common/cells";
import { MetricList } from "@/components/common/metric-list";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { DataTable } from "@/components/common/data-table";
import { initialRange } from "@/components/common/date-range-filter";
import { Section } from "@/components/common/section";
import { StatCard } from "@/components/common/stat-card";
import { UserAvatar } from "@/components/common/user-avatar";
import { DeltaHint } from "@/components/reports/delta-hint";
import { Donut } from "@/components/reports/donut";
import { Rank } from "@/components/reports/rank-badge";
import { ReportToolbar } from "@/components/reports/report-toolbar";
import { TrendChart } from "@/components/reports/telesales-charts";
import { useMoney } from "@/hooks/use-money";
import type { MasterReportData, MasterRow, MasterStats } from "@/lib/master-report";
import { TOUR_RATES, type ServiceDetail } from "@/lib/tours";
import { cn } from "@/lib/utils";

// Màu theo loại tour (cố định, không theo hạng). Debt chỉ còn ở dữ liệu cũ → chỉ hiện khi có.
const KINDS: { key: ServiceDetail; color: string }[] = [
  { key: "new", color: "var(--chart-1)" },
  { key: "retouch", color: "var(--chart-3)" },
  { key: "laser", color: "var(--chart-4)" },
  { key: "plasma", color: "var(--chart-5)" },
  { key: "debt", color: "var(--muted-foreground)" },
];

// Làm tròn: 0.07 * 100 = 7.000000000000001.
const rates = { fresh: Math.round((TOUR_RATES.new ?? 0) * 100), retouch: Math.round((TOUR_RATES.retouch ?? 0) * 100) };

/** Báo cáo Master cho quản trị viên + Master Leader: tour, hoá đơn, công, bán thêm của từng Master. */
export function MasterReportView() {
  const tt = useTranslations("tour");
  const t = useTranslations("masterReport");
  const locale = useLocale();
  const fmtMoney = useMoney();
  const [range, setRange] = React.useState(() => initialRange("thisMonth"));
  const [report, setReport] = React.useState<Awaited<ReturnType<typeof getMasterReport>> | null>(null);
  const [pending, startTransition] = React.useTransition();
  const requestId = React.useRef(0);

  const load = React.useCallback(() => {
    const current = ++requestId.current;
    startTransition(async () => {
      const next = await getMasterReport(range.from, range.to);
      if (current === requestId.current) setReport(next);
    });
  }, [range]);
  React.useEffect(load, [load]);

  const data = report?.data ?? null;
  const cur = data?.cur;
  const prev = data?.prev;
  const num = (v: number) => v.toLocaleString(locale);
  const kinds = KINDS.filter((k) => k.key !== "debt" || cur?.kinds.debt);
  const card = (key: "tours" | "customers" | "bill" | "commission" | "upsale", icon: React.ElementType, isMoney: boolean, note?: React.ReactNode,
    iconTone?: React.ComponentProps<typeof StatCard>["iconTone"]) => (
    <StatCard label={t(key)} icon={icon} iconTone={iconTone} loading={!report}
      value={cur ? (isMoney ? fmtMoney(cur[key]) : num(cur[key])) : "—"}
      hint={cur ? <DeltaHint cur={cur[key]} prev={prev?.[key]} note={note} /> : null} />
  );

  return (
    <>
      <ReportToolbar range={range} onRangeChange={setRange} pending={pending} onReload={load} />

      {report?.error ? <Alert type="error" showIcon title={report.error} /> : null}

      <div className={cn("fade-load flex flex-col gap-4", pending && report && "is-loading")}>
        {/* Điện thoại: Hoá đơn, Công mỗi số 1 hàng để không bị cắt; `dense` kéo thẻ nhỏ lên lấp chỗ trống. */}
        <div className="grid grid-flow-row-dense grid-cols-2 gap-3 lg:grid-cols-3 [&>:nth-child(2)]:max-lg:col-span-2 [&>:nth-child(3)]:max-lg:col-span-2">
          {card("tours", Sparkles, false)}
          {card("bill", ReceiptText, true, null, "success")}
          {card("commission", Wallet, true, t("rates", rates))}
          {card("customers", UsersRound, false, null, "info")}
          {card("upsale", TrendingUp, true, cur ? t("upsales", { n: num(cur.upsales) }) : null, "info")}
          <StatCard label={t("unconfirmed")} icon={ClipboardCheck} iconTone="warning" loading={!report}
            value={cur ? num(cur.unconfirmed) : "—"} hint={t("unconfirmedHint")} />
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
          <Section className="surface p-4" icon={TrendingUp} title={t("byDay")}>
            {data ? (
              <TrendChart ariaLabel={t("byDay")} labels={data.days.map((d) => dayjs(d.date).format("DD/MM"))}
                series={[
                  { label: t("tours"), data: data.days.map((d) => d.tours) },
                  { label: tt("detail_new"), data: data.days.map((d) => d.fresh) },
                ]} />
            ) : <div className="h-60 animate-pulse rounded-lg bg-muted/60" />}
          </Section>
          <Section className="surface p-4" icon={PieChart} title={t("byKind")}>
            <Donut ariaLabel={t("byKind")} label={t("unit")}
              slices={cur ? kinds.map(({ key, color }) => ({ key, color, label: tt(`detail_${key}`), value: cur.kinds[key] })) : null} />
          </Section>
        </div>

        <MasterTable data={data} loading={!report} />
      </div>
    </>
  );
}

export function MasterTable({ data, loading, brief }: {
  data: Pick<MasterReportData, "cur" | "masters"> | null;
  loading: boolean;
  /** Trang Báo cáo: bỏ cột Công tour và Chưa xác nhận, thêm hạng theo số tour. */
  brief?: boolean;
}) {
  const fmtMoney = useMoney();
  const money = (v: number) => (v ? <span className="whitespace-nowrap tabular-nums">{fmtMoney(v)}</span> : DASH);
  const t = useTranslations("masterReport");
  const tt = useTranslations("tour");
  const locale = useLocale();
  const mobile = useIsMobile();
  const cur = data?.cur;
  const kinds = KINDS.filter((k) => k.key !== "debt" || cur?.kinds.debt);
  const count = (v: number) => (v ? <span className="tabular-nums">{v.toLocaleString(locale)}</span> : DASH);

  // Cột số của bảng — dùng cho cả dòng Tổng.
  const cells: { key: string; title: string; render: (s: MasterStats) => React.ReactNode }[] = [
    { key: "tours", title: t("tours"), render: (s) => count(s.tours) },
    ...kinds.map(({ key }) => ({ key, title: tt(`detail_${key}`), render: (s: MasterStats) => count(s.kinds[key]) })),
    { key: "bill", title: t("bill"), render: (s) => money(s.bill) },
    { key: "upsale", title: t("upsale"), render: (s) => money(s.upsale) },
    ...(brief ? [] : [
      { key: "commission", title: t("commission"), render: (s: MasterStats) => <span className="font-medium">{money(s.commission)}</span> },
      { key: "unconfirmed", title: t("unconfirmed"), render: (s: MasterStats) => count(s.unconfirmed) },
    ]),
  ];
  const mobileMetrics = (r: MasterStats) => cells.map((c) => ({ label: c.title, value: c.render(r) }));
  const tours = (data?.masters ?? []).map((m) => m.tours);
  const person = (r: MasterRow) => (
    <span className="flex min-w-0 items-center gap-2 whitespace-nowrap">
      {brief ? <Rank values={tours} value={r.tours} /> : null}
      <UserAvatar src={r.avatar_url} size={22} /><span className="truncate font-medium">{r.name || "—"}</span>
    </span>
  );
  const columns: TableProps<MasterRow>["columns"] = [
    { key: "name", title: t("master"), fixed: "left", render: (_, r) => person(r) },
    ...cells.map((c) => ({ key: c.key, title: c.title, align: "right" as const, render: (_: unknown, r: MasterRow) => c.render(r) })),
  ];

  return (
    <Section title={t("byMaster")}>
      {mobile ? (
        <MetricList className="surface overflow-hidden [&_dl]:grid-cols-2 [&_dd]:text-[clamp(12px,3.5vw,14px)]" loading={loading} empty={t("empty")}
          rows={[
            ...(data?.masters ?? []).map((r) => ({ key: r.id, title: person(r), metrics: mobileMetrics(r) })),
            ...(data && data.masters.length > 1 ? [{ key: "total", title: t("total"), strong: true, metrics: mobileMetrics(data.cur) }] : []),
          ]} />
      ) : (
        <DataTable<MasterRow> pageSize={0} loading={loading} columns={columns} dataSource={data?.masters ?? []} empty={t("empty")}
          summary={() => data && data.masters.length > 1 ? (
            <Table.Summary.Row className="bg-muted/50 font-semibold">
              <Table.Summary.Cell index={0}>{t("total")}</Table.Summary.Cell>
              {cells.map((c, i) => <Table.Summary.Cell key={c.key} index={i + 1} align="right">{c.render(data.cur)}</Table.Summary.Cell>)}
            </Table.Summary.Row>
          ) : null} />
      )}
    </Section>
  );
}
