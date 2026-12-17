"use client";

import * as React from "react";
import { Alert, Button, Table, type TableProps } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDownRight, ArrowUpRight, CreditCard, HandCoins, ReceiptText, RefreshCw, Target, TrendingUp, Wallet } from "lucide-react";

import { getSalesReport } from "@/app/(app)/cards/report/actions";
import { DASH } from "@/components/common/cells";
import { DataTable } from "@/components/common/data-table";
import { DateRangeFilter, initialRange } from "@/components/common/date-range-filter";
import { NameButton, NamePhone } from "@/components/common/name-phone";
import { Section } from "@/components/common/section";
import { StatCard } from "@/components/common/stat-card";
import { UserAvatar, type StaffRef } from "@/components/common/user-avatar";
import { useCustomer360 } from "@/components/customers/customer-360/customer-360-modal";
import { PageHeader, PageToolbar } from "@/components/layout/page";
import { formatRupiah } from "@/lib/currency";
import { change, ratio, SALES_RATE } from "@/lib/reports";
import type { DebtRow, MissedRow, SellerRow } from "@/lib/sales-report";
import { cn } from "@/lib/utils";

const ddmmyyyy = (d: string) => <span className="tabular-nums">{dayjs(d).format("DD/MM/YYYY")}</span>;
const money = (v: number) => (v ? <span className="whitespace-nowrap tabular-nums">{formatRupiah(v)}</span> : DASH);

/** Báo cáo Sales: `team` = cả team (quản trị viên, Sales Leader); ngược lại chỉ số của người đang xem. */
export function SalesReportView({ team, staff }: { team: boolean; staff: StaffRef[] }) {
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
  const c360 = useCustomer360({
    ids: [...(data?.debts ?? []).flatMap((d) => d.customer?.id ?? []), ...(data?.missed ?? []).map((m) => m.customer.id)],
    staff,
  });

  /** Dòng phụ của thẻ số: tăng / giảm so với kỳ trước, kèm chú thích. */
  const hint = (cur?: number, prev?: number, note?: React.ReactNode) => {
    const delta = change(cur ?? null, prev ?? null);
    return delta == null && !note ? null : (
      <span className="flex flex-wrap items-center gap-x-2">
        {delta == null ? null : (
          <span className={cn("inline-flex items-center gap-0.5 font-medium tabular-nums", delta >= 0 ? "text-success" : "text-destructive")}
            title={t("previous")}>
            {delta >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
            {pct(Math.abs(delta))}
          </span>
        )}
        {note}
      </span>
    );
  };
  const value = (v?: number) => (v == null ? "—" : formatRupiah(v));
  const avg = total ? ratio(total.value, total.cards) : null;

  const customerCell = (c: DebtRow["customer"]) => (
    <NamePhone title={c?.full_name} phone={c?.phone}
      name={c ? <NameButton label={t("openProfile")} onClick={() => c360.open(c.id)}>{c.full_name}</NameButton> : "—"} />
  );

  const sellerColumns: TableProps<SellerRow>["columns"] = [
    { key: "name", title: t("seller"), fixed: "left", render: (_, r) => r.id
      ? <span className="flex items-center gap-2 whitespace-nowrap"><UserAvatar src={r.avatar_url} size={22} /><span className="font-medium">{r.name || "—"}</span></span>
      : <span className="text-muted-foreground">{t("unassigned")}</span> },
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
  const debtColumns: TableProps<DebtRow>["columns"] = [
    { key: "customer", title: t("customer"), render: (_, r) => customerCell(r.customer) },
    { key: "code", title: t("card"), render: (_, r) => <span className="font-medium">{r.code}</span> },
    { key: "seller", title: t("seller"), hidden: !team, render: (_, r) => r.seller ?? DASH },
    { key: "date", title: t("soldOn"), render: (_, r) => ddmmyyyy(r.date) },
    { key: "days", title: t("days"), align: "right", render: (_, r) =>
      <span className={cn("tabular-nums", r.days > 7 && "font-medium text-destructive")}>{num(r.days)}</span> },
    { key: "value", title: t("value"), align: "right", render: (_, r) => money(r.value) },
    { key: "due", title: t("due"), align: "right", render: (_, r) => <span className="font-medium">{money(r.due)}</span> },
  ];
  const missedColumns: TableProps<MissedRow>["columns"] = [
    { key: "customer", title: t("customer"), render: (_, r) => customerCell(r.customer) },
    { key: "date", title: t("arrivedOn"), render: (_, r) => ddmmyyyy(r.date) },
    { key: "seller", title: t("seller"), hidden: !team, render: (_, r) => r.seller ?? DASH },
  ];

  return (
    <>
      <PageHeader title={t("title")} actions={
        <Button icon={<RefreshCw className={cn("size-4", pending && "animate-spin")} />} onClick={load}>{t("refresh")}</Button>
      } />
      <PageToolbar><DateRangeFilter value={range} onChange={setRange} /></PageToolbar>

      {report?.error ? <Alert type="error" showIcon title={report.error} /> : null}
      {data?.overdue ? <Alert type="warning" showIcon title={t("overdue", { n: num(data.overdue) })} /> : null}

      <div className={cn("flex flex-col gap-4 transition-opacity duration-200", pending && report && "opacity-60")}>
        {/* Điện thoại: 2 số tiền lớn mỗi số 1 hàng để không bị cắt. */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 [&>:nth-child(-n+2)]:max-lg:col-span-2">
          <StatCard label={t("value")} icon={ReceiptText} loading={!report} value={value(total?.value)} hint={hint(total?.value, data?.prev.value)} />
          <StatCard label={t("collected")} icon={Wallet} iconTone="success" loading={!report} value={value(total?.collected)}
            hint={hint(total?.collected, data?.prev.collected)} />
          <StatCard label={t("cards")} icon={CreditCard} loading={!report} value={total ? num(total.cards) : "—"}
            hint={hint(total?.cards, data?.prev.cards, avg == null ? null : t("average", { value: formatRupiah(Math.round(avg)) }))} />
          <StatCard label={t("closeRate")} icon={Target} iconTone="info" loading={!report} value={pct(total ? ratio(total.cards, total.arrived) : null)}
            hint={total ? t("ofArrived", { n: num(total.arrived) }) : null} />
          <StatCard label={t("upsale")} icon={TrendingUp} iconTone="info" loading={!report} value={value(total?.upsale)}
            hint={hint(total?.upsale, data?.prev.upsale)} />
          <StatCard label={t("dueNow")} icon={HandCoins} iconTone="warning" loading={!report} value={value(total?.due)}
            hint={total ? t("dueCards", { n: num(total.dueCards) }) : null} />
        </div>

        {team ? null : <p className="text-sm text-muted-foreground">
          {total ? t("mine", { commission: formatRupiah(total.commission), discount: formatRupiah(total.discount), n: num(total.vouchers) }) : null}
        </p>}

        {team ? <Section title={t("bySeller")}>
          <DataTable<SellerRow> rowKey={(r) => r.id ?? "none"} pageSize={0} loading={!report} columns={sellerColumns} dataSource={data?.sellers ?? []}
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
          <p className="text-xs text-muted-foreground">{t("note")}</p>
        </Section> : null}

        <Section title={t("debts")}>
          <DataTable<DebtRow> loading={!report} columns={debtColumns} dataSource={data?.debts ?? []} empty={t("noDebts")} />
        </Section>
        <Section title={t("missed")}>
          <DataTable<MissedRow> rowKey={(r) => r.customer.id} loading={!report} columns={missedColumns} dataSource={data?.missed ?? []} empty={t("noMissed")} />
        </Section>
      </div>
      {c360.modal}
    </>
  );
}
