"use client";

import * as React from "react";
import Link from "next/link";
import { Alert, Table, type TableProps } from "antd";
import { useLocale, useTranslations } from "next-intl";
import { HandCoins, Megaphone, NotebookText, PiggyBank, ReceiptText, Scale, Users, Wallet } from "lucide-react";

import { getFinance } from "@/app/(app)/finance/actions";
import { DASH } from "@/components/common/cells";
import { DataTable } from "@/components/common/data-table";
import { initialRange } from "@/components/common/date-range-filter";
import { FitMoney } from "@/components/common/fit-money";
import { Section } from "@/components/common/section";
import { StatCard, StatRow } from "@/components/common/stat-card";
import { HEAD_GRAY } from "@/components/reports/column-tint";
import { DayLabel } from "@/components/reports/day-label";
import { DeltaHint } from "@/components/reports/delta-hint";
import { ReportToolbar } from "@/components/reports/report-toolbar";
import { useMoney } from "@/hooks/use-money";
import type { FinanceDay, FinanceTotals, MethodRow, MoneySource } from "@/lib/finance";
import { formatPct } from "@/lib/percent";
import { ratio } from "@/lib/reports";
import { cn } from "@/lib/utils";

const COSTS = ["ads", "master", "sales", "referral"] as const;
type CostRow = { key: (typeof COSTS)[number] | "telesales" | "total"; amount: number | null };
const DAY_SOURCES: readonly MoneySource[] = ["card", "bank", "cash", "deposit"];
const right = { align: "right" as const, className: "tabular-nums whitespace-nowrap" };

/** Báo cáo tài chính: tiền vào, chi phí phát sinh, số dư hiện tại. Không có ô nhập, mọi số tính từ CRM và Facebook Ads (lib/finance.ts). */
export function FinanceView() {
  const t = useTranslations("finance");
  const ts = useTranslations("salesReport");
  const locale = useLocale();
  const fmtMoney = useMoney();
  const [range, setRange] = React.useState(() => initialRange("last7"));
  const [report, setReport] = React.useState<Awaited<ReturnType<typeof getFinance>> | null>(null);
  const [pending, startTransition] = React.useTransition();
  const requestId = React.useRef(0);

  const load = React.useCallback(() => {
    const current = ++requestId.current;
    startTransition(async () => {
      const next = await getFinance(range.from, range.to);
      if (current === requestId.current) setReport(next);
    });
  }, [range]);
  React.useEffect(load, [load]);

  const data = report?.data ?? null;
  const cur = data?.cur;
  const loading = !report;
  const money = (v: number | null | undefined) => (v ? fmtMoney(v) : DASH);
  const share = (v: number | null) => {
    const part = cur && cur.collected > 0 ? ratio(v, cur.collected) : null;
    return part ? formatPct(part, locale) : DASH;
  };

  const stat = (key: keyof FinanceTotals, label: string, icon: React.ElementType, rest: Partial<React.ComponentProps<typeof StatCard>> & { lowerIsBetter?: boolean } = {}) => {
    const { lowerIsBetter, ...props } = rest;
    return <StatCard label={label} icon={icon} loading={loading} value={cur?.[key] == null ? "—" : <FitMoney value={cur[key]} />}
      hint={<DeltaHint cur={cur?.[key] ?? undefined} prev={data?.prev[key] ?? undefined} lowerIsBetter={lowerIsBetter} />} {...props} />;
  };

  const methods = data?.methods ?? [];
  const sum = (key: "count" | "received" | "refunded" | "net") => methods.reduce((n, m) => n + m[key], 0);
  const methodRows: (Omit<MethodRow, "method"> & { key: MoneySource | "total" })[] = data ? [
    ...methods.map(({ method, ...m }) => ({ ...m, key: method })),
    { key: "total", count: sum("count"), received: sum("received"), refunded: sum("refunded"), net: sum("net") },
  ] : [];
  const costRows: CostRow[] = cur ? [
    ...COSTS.map((key) => ({ key, amount: cur[key] })),
    { key: "telesales", amount: null },
    { key: "total", amount: cur.ads == null ? null : cur.ads + cur.pay },
  ] : [];
  const totalRow = (r: { key: string }) => (r.key === "total" ? "font-semibold" : "");

  const dayColumns: { key: string; title: string; strong?: boolean; of: (d: FinanceDay) => number | null }[] = [
    { key: "value", title: ts("value"), of: (d) => d.value },
    ...DAY_SOURCES.map((m) => ({ key: m, title: t(`method.${m}`), of: (d: FinanceDay) => d[m] })),
    { key: "refund", title: t("refunded"), of: (d) => d.refund },
    { key: "collected", title: ts("collected"), strong: true, of: (d) => d.collected },
    { key: "ads", title: t("cost.ads"), of: (d) => d.ads },
  ];
  const days = data?.days ?? [];
  const daySum = (of: (d: FinanceDay) => number | null) => days.reduce<number | null>((n, d) => { const v = of(d); return n == null || v == null ? null : n + v; }, 0);
  const columns: TableProps<FinanceDay>["columns"] = [
    { key: "date", title: t("date"), fixed: "left", render: (_, d) => <DayLabel date={d.date} /> },
    ...dayColumns.map((c) => ({ ...right, key: c.key, title: c.title, className: cn(right.className, c.strong && "font-semibold"), render: (_: unknown, d: FinanceDay) => money(c.of(d)) })),
  ];

  return (
    <>
      <ReportToolbar range={range} onRangeChange={setRange} pending={pending} onReload={load} />

      {report?.error ? <Alert type="error" showIcon title={report.error} /> : null}
      {report?.adsError ? <Alert type="warning" showIcon title={report.adsError} /> : null}

      <div className={cn("fade-load flex flex-col gap-4", pending && report && "is-loading")}>
        <StatRow>
          {stat("collected", ts("collected"), HandCoins, { iconTone: "success" })}
          {stat("ads", t("ads"), Megaphone, { iconTone: "warning", lowerIsBetter: true })}
          {stat("pay", t("pay"), Users, { iconTone: "warning", lowerIsBetter: true })}
          {stat("rest", t("rest"), Scale, { iconTone: "success" })}
          {stat("value", ts("value"), ReceiptText)}
          {stat("paid", ts("paid"), Wallet, { hint: <DeltaHint cur={cur?.paid} prev={data?.prev.paid} note={cur ? `${ts("due")}: ${fmtMoney(cur.value - cur.paid)}` : null} /> })}
          <StatCard label={t("dueNow")} icon={NotebookText} iconTone="warning" loading={loading} value={data ? <FitMoney value={data.now.due} /> : "—"}
            hint={data ? ts("dueCards", { n: data.now.dueCards.toLocaleString(locale) }) : null} />
          <StatCard label={t("heldDeposit")} icon={PiggyBank} loading={loading} value={data ? <FitMoney value={data.now.heldDeposit} /> : "—"} />
        </StatRow>

        <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
          <Section title={t("byMethod")}>
            <DataTable<(typeof methodRows)[number]> className={HEAD_GRAY} rowKey="key" pageSize={0} loading={loading} dataSource={methodRows} empty={ts("empty")} rowClassName={totalRow}
              columns={[
                { key: "method", title: t("source"), render: (_, r) => (r.key === "total" ? ts("total") : t(`method.${r.key}`)) },
                { ...right, key: "count", title: t("count"), render: (_, r) => (r.count ? r.count.toLocaleString(locale) : DASH) },
                { ...right, key: "received", title: t("received"), render: (_, r) => money(r.received) },
                { ...right, key: "refunded", title: t("refunded"), render: (_, r) => money(r.refunded) },
                { ...right, key: "net", title: ts("collected"), render: (_, r) => money(r.net) },
                { ...right, key: "share", title: ts("share"), render: (_, r) => share(r.net) },
              ]} />
          </Section>
          <Section title={t("costs")}>
            <DataTable<CostRow> className={HEAD_GRAY} rowKey="key" pageSize={0} loading={loading} dataSource={costRows} empty={ts("empty")} rowClassName={totalRow}
              columns={[
                { key: "item", title: t("item"), render: (_, r) => (r.key === "total" ? ts("total") : t(`cost.${r.key}`)) },
                { ...right, key: "amount", title: t("amount"), render: (_, r) => (r.key === "telesales" ? <Link href="/customers/performance" className="text-primary hover:underline">{t("monthly")}</Link> : money(r.amount)) },
                { ...right, key: "share", title: t("ofCollected"), render: (_, r) => share(r.amount) },
              ]} />
          </Section>
        </div>

        <Section title={t("daily")}>
          <DataTable<FinanceDay> className={HEAD_GRAY} rowKey="date" pageSize={31} loading={loading} dataSource={[...days].reverse()} empty={ts("empty")} columns={columns}
            summary={() => days.length > 1 ? (
              <Table.Summary.Row className="font-semibold">
                <Table.Summary.Cell index={0}>{ts("total")}</Table.Summary.Cell>
                {dayColumns.map((c, i) => <Table.Summary.Cell key={c.key} index={i + 1} align="right" className={right.className}>{money(daySum(c.of))}</Table.Summary.Cell>)}
              </Table.Summary.Row>
            ) : null} />
        </Section>
      </div>
    </>
  );
}
