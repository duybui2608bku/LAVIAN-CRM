"use client";

import * as React from "react";
import { Alert, Table, type TableProps } from "antd";
import { useLocale, useTranslations } from "next-intl";
import { CreditCard, HandCoins, ReceiptText, ShoppingBag, Target, TrendingUp, UserX, Wallet } from "lucide-react";

import { getSalesReport } from "@/app/(app)/cards/report/actions";
import { MetricList } from "@/components/common/metric-list";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { DASH } from "@/components/common/cells";
import { DataTable } from "@/components/common/data-table";
import { initialRange } from "@/components/common/date-range-filter";
import { Section } from "@/components/common/section";
import { StatCard } from "@/components/common/stat-card";
import { UserAvatar } from "@/components/common/user-avatar";
import { VoucherCell } from "@/components/reports/count-share";
import { DeltaHint } from "@/components/reports/delta-hint";
import { Rank } from "@/components/reports/rank-badge";
import { ReportToolbar } from "@/components/reports/report-toolbar";
import { useMoney } from "@/hooks/use-money";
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

  const value = (v?: number) => (v == null ? "—" : fmtMoney(v));
  const avg = total ? ratio(total.value, total.cards) : null;
  const perBuyer = (s?: SalesTotals) => (s ? ratio(s.value, s.buyers) : null) ?? undefined;
  const avgBuyer = perBuyer(total ?? undefined);

  return (
    <>
      <ReportToolbar range={range} onRangeChange={setRange} pending={pending} onReload={load} />

      {report?.error ? <Alert type="error" showIcon title={report.error} /> : null}

      <div className={cn("fade-load flex flex-col gap-4", pending && report && "is-loading")}>
        {/* Điện thoại: 2 số tiền lớn mỗi số 1 hàng để không bị cắt. */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 [&>:nth-child(-n+2)]:max-lg:col-span-2">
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
        </div>

        {team ? null : <p className="text-sm text-muted-foreground">
          {total ? t("mine", { commission: fmtMoney(total.commission), discount: fmtMoney(total.discount), n: num(total.vouchers) }) : null}
        </p>}

        {team ? <Section title={t("bySeller")}>
          <SalesTeamTable data={data} loading={!report} />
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
          {(r.n / total).toLocaleString(locale, { style: "percent", maximumFractionDigits: 1 })}</span> },
      ]} />
  );
}

export function SalesTeamTable({ data, loading, brief }: {
  data: Pick<SalesReportData, "cur" | "sellers"> | null;
  loading: boolean;
  /** Trang Báo cáo: bỏ cột Hoa hồng, thêm hạng theo giá trị thẻ. */
  brief?: boolean;
}) {
  const fmtMoney = useMoney();
  const money = (v: number) => (v ? <span className="whitespace-nowrap tabular-nums">{fmtMoney(v)}</span> : DASH);
  const t = useTranslations("salesReport");
  const locale = useLocale();
  const mobile = useIsMobile();
  const total = data?.cur;
  const num = (v: number) => v.toLocaleString(locale);
  const voucher = (r: SalesTotals) => <VoucherCell discount={r.discount} cards={num(r.vouchers)} />;
  const pct = (v: number | null) => v == null ? "—" : v.toLocaleString(locale, { style: "percent", maximumFractionDigits: 1 });
  // Dòng "chưa có Sales" không xếp hạng và không chiếm hạng của người khác.
  const values = (data?.sellers ?? []).filter((s) => s.id).map((s) => s.value);
  const person = (r: SellerRow) => r.id
      ? <span className="flex items-center gap-2 whitespace-nowrap">{brief ? <Rank values={values} value={r.value} /> : null}<UserAvatar src={r.avatar_url} size={22} /><span className="font-medium">{r.name || "—"}</span></span>
      : <span className="text-muted-foreground">{t("unassigned")}</span>;

  if (mobile) {
    const metrics = (r: SalesTotals) => [
      { label: t("cards"), value: num(r.cards) },
      { label: t("value"), value: money(r.value) },
      { label: t("perBuyer"), value: money(Math.round(ratio(r.value, r.buyers) ?? 0)) },
      { label: t("collected"), value: money(r.collected) },
      { label: t("arrived"), value: num(r.arrived) },
      { label: t("noPurchase"), value: num(r.noPurchase) },
      { label: t("closeRate"), value: pct(ratio(r.cards, r.expected)) },
      { label: t("upsale"), value: money(r.upsale) },
      { label: t("dueNow"), value: money(r.due) },
      { label: t("voucher"), value: voucher(r) },
      ...(brief ? [] : [{ label: t("commission", { rate: SALES_RATE * 100 }), value: money(r.commission) }]),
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
    { key: "perBuyer", title: t("perBuyer"), align: "right", render: (_, r) => money(Math.round(ratio(r.value, r.buyers) ?? 0)) },
    { key: "arrived", title: t("arrived"), align: "right", render: (_, r) => <span className="tabular-nums">{num(r.arrived)}</span> },
    { key: "noPurchase", title: t("noPurchase"), align: "right", render: (_, r) => r.noPurchase ? <span className="tabular-nums">{num(r.noPurchase)}</span> : DASH },
    { key: "closeRate", title: t("closeRate"), align: "right", render: (_, r) => <span className="tabular-nums">{pct(ratio(r.cards, r.expected))}</span> },
    { key: "upsale", title: t("upsale"), align: "right", render: (_, r) => money(r.upsale) },
    { key: "collected", title: t("collected"), align: "right", render: (_, r) => money(r.collected) },
    { key: "due", title: t("due"), align: "right", render: (_, r) => money(r.due) },
    { key: "voucher", title: t("voucher"), align: "right", render: (_, r) => voucher(r) },
    { key: "commission", title: t("commission", { rate: SALES_RATE * 100 }), align: "right", hidden: brief, render: (_, r) => <span className="font-medium">{money(r.commission)}</span> },
  ];

  return (
    <DataTable<SellerRow> rowKey={(r) => r.id ?? "none"} pageSize={0} loading={loading} columns={sellerColumns} dataSource={data?.sellers ?? []}
      empty={t("empty")}
      summary={() => total && data!.sellers.length > 1 ? (
        <Table.Summary.Row className="bg-muted/50 font-semibold">
          {[t("total"), money(total.value), num(total.cards), money(Math.round(ratio(total.value, total.buyers) ?? 0)), num(total.arrived), num(total.noPurchase), pct(ratio(total.cards, total.expected)), money(total.upsale),
            money(total.collected), money(total.due), voucher(total), ...(brief ? [] : [money(total.commission)])].map((cell, i) => (
            <Table.Summary.Cell key={i} index={i} align={i ? "right" : undefined}><span className="tabular-nums">{cell}</span></Table.Summary.Cell>
          ))}
        </Table.Summary.Row>
      ) : null} />
  );
}
