"use client";

import * as React from "react";
import { Alert, Table, type TableProps } from "antd";
import { useLocale, useTranslations } from "next-intl";
import { CreditCard, HandCoins, ReceiptText, ShoppingBag, Target, TrendingUp, UserX, Wallet } from "lucide-react";

import { getSalesReport } from "@/app/(app)/cards/report/actions";
import { MetricList } from "@/components/common/metric-list";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { ClearableSelect } from "@/components/common/clearable-select";
import { DASH } from "@/components/common/cells";
import { DataTable } from "@/components/common/data-table";
import { initialRange } from "@/components/common/date-range-filter";
import { Section } from "@/components/common/section";
import { FitMoney } from "@/components/common/fit-money";
import { StatCard, StatRow } from "@/components/common/stat-card";
import { UserAvatar } from "@/components/common/user-avatar";
import { groupCellClass, groupHeadClass, type GroupTone } from "@/components/reports/column-tint";
import { CountShare } from "@/components/reports/count-share";
import { DeltaHint } from "@/components/reports/delta-hint";
import { Rank } from "@/components/reports/rank-badge";
import { ReportToolbar } from "@/components/reports/report-toolbar";
import { useMoney } from "@/hooks/use-money";
import { formatPct } from "@/lib/percent";
import { ratio, SALES_RATE } from "@/lib/reports";
import type { SalesReportData, SalesTotals, SellerRow } from "@/lib/sales-report";
import { cn } from "@/lib/utils";
import type { NoPurchaseReason } from "@/types/appointment";

/** Báo cáo Sales: `team` = cả team (quản trị viên, Sales Leader); ngược lại chỉ số của người đang xem. */
export function SalesReportView({ team }: { team: boolean }) {
  const t = useTranslations("salesReport");
  const fmtMoney = useMoney();
  const locale = useLocale();
  const [range, setRange] = React.useState(() => initialRange("thisMonth"));
  const [report, setReport] = React.useState<Awaited<ReturnType<typeof getSalesReport>> | null>(null);
  const [seller, setSeller] = React.useState("");
  const [pending, startTransition] = React.useTransition();
  const requestId = React.useRef(0);

  const load = React.useCallback(() => {
    const current = ++requestId.current;
    startTransition(async () => {
      const next = await getSalesReport(range.from, range.to);
      if (current === requestId.current) setReport(next);
    });
  }, [range]);
  React.useEffect(load, [load]);

  const data = report?.data ?? null;
  const total = data?.cur ?? null;
  const num = (v: number) => v.toLocaleString(locale);
  const pct = (v: number | null) => (v == null ? "—" : formatPct(v, locale));

  const value = (v?: number) => (v == null ? "—" : <FitMoney shrink value={v} />);
  const avg = total ? ratio(total.value, total.cards) : null;
  const perBuyer = (s?: SalesTotals) => (s ? ratio(s.value, s.buyers) : null) ?? undefined;
  const avgBuyer = perBuyer(total ?? undefined);

  return (
    <>
      <ReportToolbar range={range} onRangeChange={setRange} pending={pending} onReload={load} />

      {report?.error ? <Alert type="error" showIcon title={report.error} /> : null}

      <div className={cn("fade-load flex flex-col gap-4", pending && report && "is-loading")}>
        <StatRow>
          <StatCard label={t("value")} icon={ReceiptText} loading={!report} value={value(total?.value)} hint={<DeltaHint cur={total?.value} prev={data?.prev.value} />} />
          <StatCard label={t("collected")} icon={Wallet} iconTone="success" loading={!report} value={value(total?.collected)}
            hint={<DeltaHint cur={total?.collected} prev={data?.prev.collected} />} />
          <StatCard label={t("cards")} icon={CreditCard} loading={!report} value={total ? num(total.cards) : "—"}
            hint={<DeltaHint cur={total?.cards} prev={data?.prev.cards} note={avg == null ? null : t("average", { value: fmtMoney(Math.round(avg)) })} />} />
          <StatCard label={t("perBuyer")} icon={ShoppingBag} loading={!report} value={value(avgBuyer == null ? undefined : Math.round(avgBuyer))}
            hint={<DeltaHint cur={avgBuyer} prev={perBuyer(data?.prev)} note={total ? t("buyers", { n: num(total.buyers) }) : null} />} />
          <StatCard label={t("closeRate")} icon={Target} iconTone="info" loading={!report} value={pct(total ? ratio(total.cards, total.expected) : null)}
            hint={total ? t("ofExpected", { n: num(total.expected) }) : null} />
          <StatCard label={t("noPurchase")} icon={UserX} iconTone="destructive" loading={!report} value={total ? num(total.noPurchase) : "—"}
            hint={total?.expected ? t("shareOfExpected", { pct: pct(ratio(total.noPurchase, total.expected)) }) : null} />
          <StatCard label={t("upsale")} icon={TrendingUp} iconTone="info" loading={!report} value={value(total?.upsale)}
            hint={<DeltaHint cur={total?.upsale} prev={data?.prev.upsale} />} />
          <StatCard label={t("dueNow")} icon={HandCoins} iconTone="warning" loading={!report} value={value(total?.due)}
            hint={total ? t("dueCards", { n: num(total.dueCards) }) : null} />
        </StatRow>

        {team ? null : <p className="text-sm text-muted-foreground">
          {total ? t("mine", { commission: fmtMoney(total.commission), discount: fmtMoney(total.discount), n: num(total.vouchers) }) : null}
        </p>}

        {team ? <Section title={t("bySeller")} extra={
          <ClearableSelect value={seller} onChange={setSeller} placeholder={t("allSellers")} ariaLabel={t("seller")}
            options={(data?.sellers ?? []).flatMap((s) => (s.id ? [{ value: s.id, label: s.name || "—" }] : []))} />}>
          <SalesTeamTable data={data} loading={!report} only={seller} />
        </Section> : null}

        <Section title={t("reasons")}>
          <NoPurchaseTable reasons={data?.reasons ?? []} loading={!report} />
        </Section>
      </div>
    </>
  );
}

/** Lý do khách không mua: số khách + tỉ trọng trên tổng khách không mua. */
function NoPurchaseTable({ reasons, loading }: { reasons: SalesReportData["reasons"]; loading: boolean }) {
  const t = useTranslations("salesReport");
  const tr = useTranslations("appointments.noPurchaseReason");
  const locale = useLocale();
  const total = reasons.reduce((s, r) => s + r.n, 0);
  return (
    <DataTable<SalesReportData["reasons"][number]> rowKey="reason" pageSize={0} loading={loading} dataSource={reasons} empty={t("reasonsEmpty")}
      columns={[
        { key: "reason", title: t("reason"), render: (_, r) => r.reason === "none" ? t("reasonNone") : tr(r.reason as NoPurchaseReason) },
        { key: "n", title: t("customers"), align: "right", width: 110, render: (_, r) => <span className="tabular-nums">{r.n.toLocaleString(locale)}</span> },
        { key: "share", title: t("share"), align: "right", width: 90, render: (_, r) => <span className="tabular-nums">
          {formatPct(r.n / total, locale)}</span> },
      ]} />
  );
}

/** Màu thanh tỷ trọng, theo thứ tự dòng. */
const SHARE_COLORS = ["var(--chart-2)", "var(--chart-5)", "var(--chart-3)", "var(--chart-4)", "var(--chart-1)"];

export function SalesTeamTable({ data, loading, ranked, only }: {
  data: Pick<SalesReportData, "cur" | "sellers"> | null;
  loading: boolean;
  /** Trang Báo cáo: thêm hạng theo giá trị thẻ. */
  ranked?: boolean;
  /** Chỉ hiện 1 Sales (id); trống = mọi người. */
  only?: string;
}) {
  const fmtMoney = useMoney();
  const t = useTranslations("salesReport");
  const locale = useLocale();
  const mobile = useIsMobile();
  const num = (v: number) => v.toLocaleString(locale);
  /** Ô số kèm dòng phụ; số 0 → "—". */
  const cell = (v: number, text: string, sub: string | null = null, className?: string) =>
    v ? <CountShare value={text} share={sub} className={className} /> : DASH;
  const money = (v: number, sub?: string | null, className?: string) => cell(v, fmtMoney(v), sub, className);
  const share = (key: "bought" | "paid", v: number | null) => (v ? t(`sub.${key}`, { pct: formatPct(v, locale) }) : null);
  const aov = (r: SalesTotals) => Math.round(ratio(r.value, r.buyers) ?? 0);

  // Không hiện dòng "Chưa gán"; dòng Tổng vẫn gồm phần đó để khớp các ô số (chủ dự án chốt 26/12/2026).
  const all = (data?.sellers ?? []).filter((s) => s.id);
  // Người đang chọn không có trong kỳ mới → hiện lại mọi người.
  const picked = all.filter((s) => s.id === only);
  const sellers = picked.length ? picked : all;
  const total = !picked.length && (data?.sellers.length ?? 0) > 1 ? data?.cur : undefined;
  const values = all.map((s) => s.value);
  const person = (r: SellerRow) => (
    <span className="flex items-center gap-2 whitespace-nowrap">
      {ranked ? <Rank values={values} value={r.value} /> : null}
      <UserAvatar src={r.avatar_url} size={22} /><span className="font-medium">{r.name || "—"}</span>
    </span>
  );

  // Cột theo nhóm, dùng chung cho dòng Sales, dòng Tổng và điện thoại. `strong` = cột chính của nhóm.
  type Cell = { key: string; title: string; strong?: boolean; sort: (r: SalesTotals) => number; render: (r: SalesTotals) => React.ReactNode };
  const groups: { key: string; tone: GroupTone; title: string; cells: Cell[] }[] = [
    { key: "customers", tone: "info", title: t("group.customers"), cells: [
      { key: "arrived", title: t("arrived"), sort: (r) => r.arrived, render: (r) => cell(r.arrived, num(r.arrived)) },
      { key: "bought", title: t("bought"), sort: (r) => r.buyers, render: (r) => cell(r.buyers, num(r.buyers), share("bought", ratio(r.buyers, r.arrived))) },
    ] },
    { key: "revenue", tone: "success", title: t("group.revenue"), cells: [
      { key: "value", title: t("value"), strong: true, sort: (r) => r.value, render: (r) => money(r.value) },
      { key: "collected", title: t("collected"), sort: (r) => r.collected,
        render: (r) => money(r.collected, share("paid", ratio(r.collected, r.value)), "text-success") },
      { key: "due", title: t("due"), sort: (r) => r.due, render: (r) => money(r.due, null, "text-warning") },
    ] },
    { key: "performance", tone: "primary", title: t("group.performance"), cells: [
      { key: "perBuyer", title: t("perBuyer"), sort: aov, render: (r) => money(aov(r), t("sub.cards", { n: num(r.cards) })) },
      { key: "upsale", title: t("upsale"), sort: (r) => r.upsale, render: (r) => money(r.upsale, t("sub.cards", { n: num(r.upsaleCards) })) },
      { key: "voucher", title: t("voucher"), sort: (r) => r.discount, render: (r) => money(r.discount, t("sub.cards", { n: num(r.vouchers) })) },
    ] },
    { key: "income", tone: "warning", title: t("group.income"), cells: [
      { key: "commission", title: t("commission", { rate: SALES_RATE * 100 }), strong: true, sort: (r) => r.commission, render: (r) => money(r.commission) },
    ] },
  ];
  const cells = groups.flatMap((g) => g.cells.map((c, i) => ({ ...c, className: groupCellClass(g.tone, i === 0, c.strong) })));
  const shares = picked.length ? null : <RevenueShare sellers={all} />;

  if (mobile) {
    const metrics = (r: SalesTotals) => cells.map((c) => ({ label: c.title, value: c.render(r) }));
    return (
      <div className="surface overflow-hidden">
        <MetricList className="[&_dl]:grid-cols-2 [&_dd]:text-[clamp(12px,3.5vw,14px)]"
          loading={loading} empty={t("empty")}
          rows={[
            ...sellers.map((r) => ({ key: r.id!, title: person(r), metrics: metrics(r) })),
            ...(total ? [{ key: "total", title: t("total"), strong: true, metrics: metrics(total) }] : []),
          ]} />
        {shares}
      </div>
    );
  }

  const columns: TableProps<SellerRow>["columns"] = [
    { key: "name", title: t("seller"), fixed: "left", render: (_, r) => person(r) },
    ...groups.map((g) => ({
      key: g.key, title: g.title, align: "center" as const, className: groupHeadClass(g.tone),
      children: g.cells.map((c, i) => ({
        key: c.key, title: c.title, align: "right" as const, className: groupCellClass(g.tone, i === 0, c.strong),
        sorter: (a: SellerRow, b: SellerRow) => c.sort(a) - c.sort(b),
        render: (_: unknown, r: SellerRow) => c.render(r),
      })),
    })),
  ];

  return (
    <div className="surface overflow-hidden">
      <DataTable<SellerRow> className="rounded-none! border-0! shadow-none!" rowKey={(r) => r.id!} pageSize={0} loading={loading} columns={columns} dataSource={sellers}
        empty={t("empty")}
        summary={() => total ? (
          <Table.Summary.Row className="bg-muted/50 font-semibold">
            <Table.Summary.Cell index={0}>{t("total")}</Table.Summary.Cell>
            {cells.map((c, i) => <Table.Summary.Cell key={c.key} index={i + 1} align="right" className={c.className}>{c.render(total)}</Table.Summary.Cell>)}
          </Table.Summary.Row>
        ) : null} />
      {shares}
    </div>
  );
}

/** Thanh tỷ trọng doanh thu giữa các Sales có bán trong kỳ; dưới 2 người thì không hiện. */
function RevenueShare({ sellers }: { sellers: readonly SellerRow[] }) {
  const t = useTranslations("salesReport");
  const locale = useLocale();
  const rows = sellers.filter((s) => s.value > 0).map((s, i) => ({ ...s, color: SHARE_COLORS[i % SHARE_COLORS.length] }));
  const sum = rows.reduce((n, s) => n + s.value, 0);
  if (rows.length < 2) return null;
  return (
    <div className="flex flex-col gap-2.5 border-t border-border p-4">
      <h4 className="text-sm font-semibold">{t("revenueShare")}</h4>
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {rows.map((s) => <span key={s.id} style={{ flexGrow: s.value / sum, flexBasis: 0, background: s.color }} />)}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        {rows.map((s) => (
          <li key={s.id} className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: s.color }} />
            {s.name || "—"} <span className="font-semibold tabular-nums">{formatPct(s.value / sum, locale)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
