"use client";

import * as React from "react";
import { Alert, Table, type TableProps } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import { ClipboardCheck, PieChart, ReceiptText, Sparkles, TrendingUp, UsersRound, Wallet } from "lucide-react";

import { getMasterReport } from "@/app/(app)/tour/report/actions";
import { DASH } from "@/components/common/cells";
import { ClearableSelect } from "@/components/common/clearable-select";
import { MetricList } from "@/components/common/metric-list";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { DataTable } from "@/components/common/data-table";
import { initialRange } from "@/components/common/date-range-filter";
import { Section } from "@/components/common/section";
import { StatCard } from "@/components/common/stat-card";
import { UserAvatar } from "@/components/common/user-avatar";
import { groupCellClass, HEAD_GRAY } from "@/components/reports/column-tint";
import { CountShare } from "@/components/reports/count-share";
import { DeltaHint } from "@/components/reports/delta-hint";
import { Donut } from "@/components/reports/donut";
import { MasterReviewsModal } from "@/components/reports/master-reviews-modal";
import { Rank } from "@/components/reports/rank-badge";
import { ReportToolbar } from "@/components/reports/report-toolbar";
import { TrendChart } from "@/components/reports/telesales-charts";
import { useMoney } from "@/hooks/use-money";
import type { MasterReportData, MasterRow, MasterStats } from "@/lib/master-report";
import { chartColor } from "@/lib/chart-colors";
import { formatPct } from "@/lib/percent";
import { starLevel } from "@/lib/ratings";
import { TOUR_RATES, type ServiceDetail } from "@/lib/tours";
import { cn } from "@/lib/utils";

// Màu theo loại tour (cố định, không theo hạng). Debt chỉ còn ở dữ liệu cũ → chỉ hiện khi có.
const KINDS: { key: ServiceDetail; color: string }[] = [
  { key: "new", color: chartColor(0) },
  { key: "retouch", color: chartColor(1) },
  { key: "laser", color: chartColor(2) },
  { key: "plasma", color: chartColor(3) },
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
        <div className="grid grid-flow-row-dense grid-cols-2 gap-3 md:grid-cols-3 [&>:nth-child(2)]:max-md:col-span-2 [&>:nth-child(3)]:max-md:col-span-2">
          {card("tours", Sparkles, false)}
          {card("bill", ReceiptText, true, null, "success")}
          {card("commission", Wallet, true, t("rates", rates))}
          {card("customers", UsersRound, false)}
          {card("upsale", TrendingUp, true, cur ? t("upsales", { n: num(cur.upsales) }) : null)}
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

type RatingKey = keyof MasterStats["ratings"];

export function MasterTable({ data, loading, brief }: {
  data: Pick<MasterReportData, "cur" | "masters" | "reviews"> | null;
  loading: boolean;
  /** Trang Báo cáo: bỏ cột Hoa hồng và ô chọn Master, thêm hạng theo số tour. */
  brief?: boolean;
}) {
  const fmtMoney = useMoney();
  const t = useTranslations("masterReport");
  const tt = useTranslations("tour");
  const locale = useLocale();
  const mobile = useIsMobile();
  const [only, setOnly] = React.useState("");
  const [opened, setOpened] = React.useState<{ master?: string; level: RatingKey } | null>(null);
  const num = (v: number) => v.toLocaleString(locale);
  const count = (v: number) => (v ? <span className="tabular-nums">{num(v)}</span> : DASH);
  const money = (v: number, sub: string | null = null) => (v ? <CountShare value={fmtMoney(v)} share={sub} /> : DASH);

  const all = data?.masters ?? [];
  // Người đang chọn không có trong kỳ mới → hiện lại mọi người.
  const picked = all.filter((m) => m.id === only);
  const masters = picked.length ? picked : all;
  const total = !picked.length && all.length > 1 ? data?.cur : undefined;
  const kinds = KINDS.filter((k) => k.key !== "debt" || data?.cur.kinds.debt);
  const tours = all.map((m) => m.tours);
  const nameOf = (id: string) => all.find((m) => m.id === id)?.name;
  const person = (r: MasterRow) => (
    <span className="flex min-w-0 items-center gap-2 whitespace-nowrap">
      {brief ? <Rank values={tours} value={r.tours} /> : null}
      <UserAvatar src={r.avatar_url} size={22} /><span className="truncate font-medium">{r.name || "—"}</span>
    </span>
  );

  // `id` = Master của dòng, không có ở dòng Tổng.
  type Shown = MasterStats & { id?: string };
  // Cột theo nhóm, dùng chung cho dòng Master, dòng Tổng và điện thoại. `strong` = cột chính của nhóm.
  type Cell = { key: string; title: string; strong?: boolean; sort: (s: MasterStats) => number; render: (s: Shown) => React.ReactNode };
  // Có `reviews` (quản trị viên) và số khác 0 → bấm vào số để xem từng đánh giá.
  const openable = (s: Shown, level: RatingKey, node: React.ReactNode) => data?.reviews && s.ratings[level]
    ? <button type="button" title={t("rating.view")} className="cursor-pointer underline decoration-dotted underline-offset-4 hover:decoration-solid"
        onClick={() => setOpened({ master: s.id, level })}>{node}</button>
    : node;
  const rating = (key: "good" | "neutral" | "bad", className: string): Cell => ({
    key, title: t(`rating.${key}`), sort: (s) => s.ratings[key],
    // Có đánh giá thì hiện cả số 0: "0 khách xấu" khác với chưa ai đánh giá.
    render: (s) => s.ratings.total
      ? <CountShare value={openable(s, key, t("rating.people", { n: num(s.ratings[key]) }))} share={formatPct(s.ratings[key] / s.ratings.total, locale)} className={className} /> : DASH,
  });
  const groups: Cell[][] = [
    [
      ...kinds.map(({ key }): Cell => ({ key, title: tt(`detail_${key}`), sort: (s) => s.kinds[key], render: (s) => count(s.kinds[key]) })),
      { key: "tours", title: t("totalTours"), strong: true, sort: (s) => s.tours, render: (s) => count(s.tours) },
    ],
    [
      { key: "bill", title: t("bill"), sort: (s) => s.bill, render: (s) => money(s.bill, t("bills", { n: num(s.bills) })) },
      { key: "upsale", title: t("upsale"), sort: (s) => s.upsale, render: (s) => money(s.upsale) },
      ...(brief ? [] : [{ key: "commission", title: t("commission"), strong: true, sort: (s: MasterStats) => s.commission, render: (s: Shown) => money(s.commission) }]),
    ],
    [
      rating("good", "text-success"), rating("neutral", "text-warning"), rating("bad", "text-destructive"),
      { key: "rated", title: t("rating.total"), strong: true, sort: (s) => s.ratings.total, render: (s) => openable(s, "total", count(s.ratings.total)) },
    ],
  ];
  const cells = groups.flatMap((g) => g.map((c, i) => ({ ...c, className: groupCellClass(i === 0, c.strong) })));
  const metrics = (s: Shown) => cells.map((c) => ({ label: c.title, value: c.render(s) }));

  const columns: TableProps<MasterRow>["columns"] = [
    { key: "name", title: t("master"), fixed: "left", render: (_, r) => person(r) },
    ...cells.map((c) => ({
      key: c.key, title: c.title, align: "right" as const, className: c.className,
      sorter: (a: MasterRow, b: MasterRow) => c.sort(a) - c.sort(b),
      render: (_: unknown, r: MasterRow) => c.render(r),
    })),
  ];

  return (
    <Section title={t("byMaster")} extra={brief || all.length < 2 ? null : (
      <ClearableSelect value={only} onChange={setOnly} placeholder={t("allMasters")} ariaLabel={t("master")}
        options={all.map((m) => ({ value: m.id, label: m.name || "—" }))} />
    )}>
      {mobile ? (
        <MetricList className="surface overflow-hidden [&_dl]:grid-cols-2 [&_dd]:text-[clamp(12px,3.5vw,14px)]" loading={loading} empty={t("empty")}
          rows={[
            ...masters.map((r) => ({ key: r.id, title: person(r), metrics: metrics(r) })),
            ...(total ? [{ key: "total", title: t("total"), strong: true, metrics: metrics(total) }] : []),
          ]} />
      ) : (
        <DataTable<MasterRow> className={HEAD_GRAY} pageSize={0} loading={loading} columns={columns} dataSource={masters} empty={t("empty")}
          summary={() => total ? (
            <Table.Summary.Row className="font-semibold">
              <Table.Summary.Cell index={0}>{t("total")}</Table.Summary.Cell>
              {cells.map((c, i) => <Table.Summary.Cell key={c.key} index={i + 1} align="right" className={c.className}>{c.render(total)}</Table.Summary.Cell>)}
            </Table.Summary.Row>
          ) : null} />
      )}
      {opened ? (
        <MasterReviewsModal onClose={() => setOpened(null)}
          title={`${opened.master ? nameOf(opened.master) ?? "—" : t("total")} · ${t(`rating.${opened.level}`)}`}
          masterName={opened.master ? undefined : nameOf}
          reviews={(data?.reviews ?? []).filter((r) => (!opened.master || r.master_id === opened.master)
            && (opened.level === "total" || starLevel(r.master_stars) === opened.level))} />
      ) : null}
    </Section>
  );
}
