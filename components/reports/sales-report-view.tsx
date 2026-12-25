"use client";

import * as React from "react";
import { Alert, Table, type TableProps } from "antd";
import { useLocale, useTranslations } from "next-intl";
import { CreditCard, HandCoins, ReceiptText, Target, TrendingUp, Wallet } from "lucide-react";

import { getSalesReport } from "@/app/(app)/cards/report/actions";
import { MetricList } from "@/components/common/metric-list";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { DASH } from "@/components/common/cells";
import { DataTable } from "@/components/common/data-table";
import { initialRange } from "@/components/common/date-range-filter";
import { Section } from "@/components/common/section";
import { StatCard } from "@/components/common/stat-card";
import { UserAvatar } from "@/components/common/user-avatar";
import { DeltaHint } from "@/components/reports/delta-hint";
import { ReportToolbar } from "@/components/reports/report-toolbar";
import { formatRupiah } from "@/lib/currency";
import { ratio, SALES_RATE } from "@/lib/reports";
import type { SalesReportData, SalesTotals, SellerRow } from "@/lib/sales-report";
import { cn } from "@/lib/utils";

const money = (v: number) => (v ? <span className="whitespace-nowrap tabular-nums">{formatRupiah(v)}</span> : DASH);

/** Báo cáo Sales: `team` = cả team (quản trị viên, Sales Leader); ngược lại chỉ số của người đang xem. */
export function SalesReportView({ team }: { team: boolean }) {
  const t = useTranslations("salesReport");
  const locale = useLocale();
  const [range, setRange] = React.useState(() => initialRange("thisMonth"));
  const [report, setReport] = React.useState<Awaited<ReturnType<typeof getSalesReport>> | null>(null);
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
  const pct = (v: number | null) => (v == null ? "—" : `${(v * 100).toLocaleString(locale, { maximumFractionDigits: 1 })}%`);

  const value = (v?: number) => (v == null ? "—" : formatRupiah(v));
  const avg = total ? ratio(total.value, total.cards) : null;

  return (
    <>
      <ReportToolbar range={range} onRangeChange={setRange} pending={pending} onReload={load} />

      {report?.error ? <Alert type="error" showIcon title={report.error} /> : null}

      <div className={cn("fade-load flex flex-col gap-4", pending && report && "is-loading")}>
        {/* Điện thoại: 2 số tiền lớn mỗi số 1 hàng để không bị cắt. */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 [&>:nth-child(-n+2)]:max-lg:col-span-2">
          <StatCard label={t("value")} icon={ReceiptText} loading={!report} value={value(total?.value)} hint={<DeltaHint cur={total?.value} prev={data?.prev.value} />} />
          <StatCard label={t("collected")} icon={Wallet} iconTone="success" loading={!report} value={value(total?.collected)}
            hint={<DeltaHint cur={total?.collected} prev={data?.prev.collected} />} />
          <StatCard label={t("cards")} icon={CreditCard} loading={!report} value={total ? num(total.cards) : "—"}
            hint={<DeltaHint cur={total?.cards} prev={data?.prev.cards} note={avg == null ? null : t("average", { value: formatRupiah(Math.round(avg)) })} />} />
          <StatCard label={t("closeRate")} icon={Target} iconTone="info" loading={!report} value={pct(total ? ratio(total.cards, total.arrived) : null)}
            hint={total ? t("ofArrived", { n: num(total.arrived) }) : null} />
          <StatCard label={t("upsale")} icon={TrendingUp} iconTone="info" loading={!report} value={value(total?.upsale)}
            hint={<DeltaHint cur={total?.upsale} prev={data?.prev.upsale} />} />
          <StatCard label={t("dueNow")} icon={HandCoins} iconTone="warning" loading={!report} value={value(total?.due)}
            hint={total ? t("dueCards", { n: num(total.dueCards) }) : null} />
        </div>

        {team ? null : <p className="text-sm text-muted-foreground">
          {total ? t("mine", { commission: formatRupiah(total.commission), discount: formatRupiah(total.discount), n: num(total.vouchers) }) : null}
        </p>}

        {team ? <Section title={t("bySeller")}>
          <SalesTeamTable data={data} loading={!report} />
          <p className="text-xs text-muted-foreground">{t("note")}</p>
        </Section> : null}
      </div>
    </>
  );
}

export function SalesTeamTable({ data, loading }: {
  data: Pick<SalesReportData, "cur" | "sellers"> | null;
  loading: boolean;
}) {
  const t = useTranslations("salesReport");
  const locale = useLocale();
  const mobile = useIsMobile();
  const total = data?.cur;
  const num = (v: number) => v.toLocaleString(locale);
  const pct = (v: number | null) => v == null ? "—" : v.toLocaleString(locale, { style: "percent", maximumFractionDigits: 1 });
  const person = (r: SellerRow) => r.id
      ? <span className="flex items-center gap-2 whitespace-nowrap"><UserAvatar src={r.avatar_url} size={22} /><span className="font-medium">{r.name || "—"}</span></span>
      : <span className="text-muted-foreground">{t("unassigned")}</span>;

  if (mobile) {
    const metrics = (r: SalesTotals) => [
      { label: t("cards"), value: num(r.cards) },
      { label: t("value"), value: money(r.value) },
      { label: t("collected"), value: money(r.collected) },
      { label: t("commission", { rate: SALES_RATE * 100 }), value: money(r.commission) },
      { label: t("arrived"), value: num(r.arrived) },
      { label: t("closeRate"), value: pct(ratio(r.cards, r.arrived)) },
      { label: t("upsale"), value: money(r.upsale) },
      { label: t("voucher") + " (" + num(r.vouchers) + ")", value: money(r.discount) },
      { label: t("dueNow"), value: money(r.due) },
    ];
    return (
      <MetricList className="surface overflow-hidden [&_dl]:grid-cols-2 [&_dd]:text-[clamp(12px,3.5vw,14px)]"
        loading={loading} empty={t("empty")}
        rows={[
          ...(data?.sellers ?? []).map((r) => ({ key: r.id ?? "none", title: person(r), metrics: metrics(r) })),
          ...(data && data.sellers.length > 1 ? [{ key: "total", title: t("total"), strong: true, metrics: metrics(data.cur) }] : []),
        ]} />
    );
  }

  const sellerColumns: TableProps<SellerRow>["columns"] = [
    { key: "name", title: t("seller"), fixed: "left", render: (_, r) => person(r) },
    { key: "value", title: t("value"), align: "right", render: (_, r) => money(r.value) },
    { key: "cards", title: t("cards"), align: "right", render: (_, r) => <span className="tabular-nums">{num(r.cards)}</span> },
    { key: "arrived", title: t("arrived"), align: "right", render: (_, r) => <span className="tabular-nums">{num(r.arrived)}</span> },
    { key: "closeRate", title: t("closeRate"), align: "right", render: (_, r) => <span className="tabular-nums">{pct(ratio(r.cards, r.arrived))}</span> },
    { key: "upsale", title: t("upsale"), align: "right", render: (_, r) => money(r.upsale) },
    { key: "voucher", title: t("voucher"), align: "right", render: (_, r) => r.vouchers
      ? <span className="whitespace-nowrap tabular-nums">{formatRupiah(r.discount)} <span className="text-muted-foreground">({num(r.vouchers)})</span></span> : DASH },
    { key: "collected", title: t("collected"), align: "right", render: (_, r) => money(r.collected) },
    { key: "commission", title: t("commission", { rate: SALES_RATE * 100 }), align: "right", render: (_, r) => <span className="font-medium">{money(r.commission)}</span> },
    { key: "due", title: t("due"), align: "right", render: (_, r) => money(r.due) },
  ];

  return (
    <DataTable<SellerRow> rowKey={(r) => r.id ?? "none"} pageSize={0} loading={loading} columns={sellerColumns} dataSource={data?.sellers ?? []}
      empty={t("empty")}
      summary={() => total && data!.sellers.length > 1 ? (
        <Table.Summary.Row className="bg-muted/50 font-semibold">
          {[t("total"), money(total.value), num(total.cards), num(total.arrived), pct(ratio(total.cards, total.arrived)), money(total.upsale),
            <>{money(total.discount)} <span className="text-muted-foreground">({num(total.vouchers)})</span></>,
            money(total.collected), money(total.commission), money(total.due)].map((cell, i) => (
            <Table.Summary.Cell key={i} index={i} align={i ? "right" : undefined}><span className="tabular-nums">{cell}</span></Table.Summary.Cell>
          ))}
        </Table.Summary.Row>
      ) : null} />
  );
}
