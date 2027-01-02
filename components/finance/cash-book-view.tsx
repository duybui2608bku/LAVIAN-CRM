"use client";

import * as React from "react";
import { Alert, Button, DatePicker, Table, type TableProps } from "antd";
import dayjs from "dayjs";
import { useTranslations } from "next-intl";
import { ArrowLeftRight, HandCoins, PiggyBank, ReceiptText, Wallet } from "lucide-react";

import { getCashBook, saveOpening } from "@/app/(app)/finance/actions";
import { DASH } from "@/components/common/cells";
import { DataTable } from "@/components/common/data-table";
import { initialRange } from "@/components/common/date-range-filter";
import { FitMoney } from "@/components/common/fit-money";
import { FormDrawer } from "@/components/common/form-drawer";
import { MoneyInput } from "@/components/common/money-input";
import { Section } from "@/components/common/section";
import { StatCard } from "@/components/common/stat-card";
import { HEAD_GRAY } from "@/components/reports/column-tint";
import { ReportToolbar } from "@/components/reports/report-toolbar";
import { useIsTouch } from "@/hooks/use-is-mobile";
import { useMoney } from "@/hooks/use-money";
import { RECEIPTS, type CashDay, type CashOpening, type CashTotals, type Expense } from "@/lib/cash-book";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const NUM = "tabular-nums whitespace-nowrap";
const fmtDay = (d: string) => dayjs(d).format("DD/MM/YYYY");

/** Sổ thu chi theo ngày: tồn đầu, thực thu, chi, tồn cuối (lib/cash-book.ts). Chỉ nhập tồn đầu tháng ở đây và Chi khác ở trang con. */
export function CashBookView() {
  const t = useTranslations("finance");
  const ts = useTranslations("salesReport");
  const fmtMoney = useMoney();
  const [range, setRange] = React.useState(() => initialRange("thisMonth"));
  const [report, setReport] = React.useState<Awaited<ReturnType<typeof getCashBook>> | null>(null);
  const [pending, startTransition] = React.useTransition();
  const requestId = React.useRef(0);
  const [setup, setSetup] = React.useState(false);
  const [openDay, setOpenDay] = React.useState<CashDay | null>(null);

  const load = React.useCallback(() => {
    const current = ++requestId.current;
    startTransition(async () => {
      const next = await getCashBook(range.from, range.to);
      if (current === requestId.current) setReport(next);
    });
  }, [range]);
  React.useEffect(load, [load]);

  const data = report?.data ?? null;
  const total = data?.total ?? null;
  const loading = !report;
  const signed = (v: number) => `${v > 0 ? "+" : ""}${fmtMoney(v)}`;

  const stat = (label: string, icon: React.ElementType, value: number | null | undefined, rest: Partial<React.ComponentProps<typeof StatCard>> = {}) =>
    <StatCard label={label} icon={icon} loading={loading} value={value == null ? "—" : <FitMoney value={value} />} {...rest} />;

  const cols: { key: keyof Omit<CashTotals, "receipts">; title: string; className?: string; signed?: boolean }[] = [
    { key: "open", title: t("open") },
    { key: "income", title: ts("collected"), className: "text-success" },
    { key: "ads", title: t("ads") },
    { key: "other", title: t("other") },
    { key: "out", title: t("out"), className: "text-warning" },
    { key: "net", title: t("net"), signed: true },
    { key: "close", title: t("close"), className: "font-semibold" },
  ];
  const cell = (c: (typeof cols)[number], r: CashTotals) => {
    const v = r[c.key];
    // Tồn bằng 0 là số thật, khác với chưa biết.
    if (v == null || (v === 0 && c.key !== "open" && c.key !== "close")) return DASH;
    return <span className={cn(c.className, c.signed && (v < 0 ? "text-destructive" : "text-success"))}>{c.signed ? signed(v) : fmtMoney(v)}</span>;
  };
  const columns: TableProps<CashDay>["columns"] = [
    { key: "date", title: t("date"), fixed: "left", render: (_, d) => <span className={NUM}>{fmtDay(d.date)}</span> },
    ...cols.map((c) => ({ key: c.key, title: c.title, align: "right" as const, className: NUM, render: (_: unknown, d: CashDay) => cell(c, d) })),
    { key: "actions", title: "", align: "right", render: (_, d) => <Button type="link" size="small" onClick={() => setOpenDay(d)}>{t("detail")}</Button> },
  ];
  const facts = data ? [
    { label: ts("value"), value: data.sales.value }, { label: ts("paid"), value: data.sales.paid },
    { label: ts("due"), value: data.sales.due }, { label: t("ads"), value: total?.ads ?? null },
  ] : [];

  return (
    <>
      <ReportToolbar range={range} onRangeChange={setRange} pending={pending} onReload={load}
        end={<Button type="primary" icon={<PiggyBank className="size-4" />} disabled={!data} onClick={() => setSetup(true)}>{t("setOpening")}</Button>} />

      {report?.error ? <Alert type="error" showIcon title={report.error} /> : null}
      {report?.adsError ? <Alert type="warning" showIcon title={report.adsError} /> : null}
      {total && data?.days[0].open == null ? <Alert type="info" showIcon title={t("noOpening")} /> : null}

      <div className={cn("fade-load flex flex-col gap-4", pending && report && "is-loading")}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 compact:gap-2 max-lg:[&>:last-child]:col-span-2">
          {stat(t("periodOpen"), PiggyBank, total?.open)}
          {stat(ts("collected"), HandCoins, total?.income, { iconTone: "success" })}
          {stat(t("out"), ReceiptText, total?.out, { iconTone: "warning" })}
          {stat(t("periodNet"), ArrowLeftRight, total?.net, { iconTone: (total?.net ?? 0) < 0 ? "destructive" : "success" })}
          {stat(t("periodClose"), Wallet, total?.close)}
        </div>
        {facts.length ? (
          <dl className="surface flex flex-wrap gap-x-6 gap-y-2 px-4 py-3 text-sm">
            {facts.map((f) => <div key={f.label} className="flex gap-2">
              <dt className="text-muted-foreground">{f.label}</dt>
              <dd className={cn(NUM, "font-semibold")}>{f.value == null ? "—" : fmtMoney(f.value)}</dd>
            </div>)}
          </dl>
        ) : null}

        <Section title={t("daily")}>
          <DataTable<CashDay> className={HEAD_GRAY} rowKey="date" pageSize={31} loading={loading} dataSource={data?.days.toReversed() ?? []} empty={ts("empty")} columns={columns}
            summary={() => total ? (
              <Table.Summary.Row className="font-semibold">
                <Table.Summary.Cell index={0}>{t("wholePeriod")}</Table.Summary.Cell>
                {cols.map((c, i) => <Table.Summary.Cell key={c.key} index={i + 1} align="right" className={NUM}>{cell(c, total)}</Table.Summary.Cell>)}
                <Table.Summary.Cell index={cols.length + 1} />
              </Table.Summary.Row>
            ) : null} />
        </Section>
      </div>

      {setup && data ? <OpeningDrawer openings={data.openings} month={dayjs(range.to).format("YYYY-MM-01")} onClose={() => setSetup(false)} onSaved={load} /> : null}
      {openDay && data ? <DayDrawer day={openDay} expenses={data.expenses.filter((e) => e.spent_on === openDay.date)} onClose={() => setOpenDay(null)} /> : null}
    </>
  );
}

/** Nhập tiền đang có lúc bắt đầu tháng, mỗi tháng 1 lần. Xoá trống = bỏ số đã nhập. */
function OpeningDrawer({ openings, month: initial, onClose, onSaved }: {
  openings: readonly CashOpening[]; month: string; onClose: () => void; onSaved: () => void;
}) {
  const t = useTranslations("finance");
  const touch = useIsTouch();
  const savedOf = (m: string) => openings.find((o) => o.month === m)?.amount ?? null;
  const [month, setMonth] = React.useState(initial);
  const [amount, setAmount] = React.useState(() => savedOf(initial));
  const [pending, start] = React.useTransition();
  const submit = () => {
    if (amount === savedOf(month)) return onClose();
    start(async () => {
      const { error } = await saveOpening(month, amount);
      if (error) return void toast.error(error);
      toast.success(t("saved"));
      onSaved();
      onClose();
    });
  };
  return (
    <FormDrawer open title={t("setOpening")} pending={pending} onSubmit={submit} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("month")}
          <DatePicker picker="month" className="w-full" format="MM/YYYY" allowClear={false} inputReadOnly={touch} value={dayjs(month)}
            onChange={(d) => { if (d) { const m = d.format("YYYY-MM-01"); setMonth(m); setAmount(savedOf(m)); } }} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("openingAt", { day: fmtDay(month) })}
          <MoneyInput value={amount} onChange={setAmount} />
        </label>
      </div>
    </FormDrawer>
  );
}

/** Chi tiết 1 ngày: tiền thu theo phương thức, từng khoản chi. */
function DayDrawer({ day, expenses, onClose }: { day: CashDay; expenses: readonly Expense[]; onClose: () => void }) {
  const t = useTranslations("finance");
  const ts = useTranslations("salesReport");
  const fmtMoney = useMoney();
  const row = (key: string, label: React.ReactNode, value: number | null, strong?: boolean) => (
    <li key={key} className={cn("flex items-start justify-between gap-4 py-2", strong && "font-semibold")}>
      <span className="min-w-0 break-words">{label}</span>
      <span className={NUM}>{value == null ? DASH : fmtMoney(value)}</span>
    </li>
  );
  return (
    <FormDrawer open title={fmtDay(day.date)} onClose={onClose}>
      <div className="flex flex-col gap-6">
        <ul className="divide-y divide-border">{row("open", t("open"), day.open)}{row("net", t("net"), day.net)}{row("close", t("close"), day.close, true)}</ul>
        <Section title={ts("collected")}>
          <ul className="divide-y divide-border">
            {RECEIPTS.filter((k) => day.receipts[k]).map((k) => row(k, t(`receipt.${k}`), day.receipts[k]))}
            {row("total", ts("total"), day.income, true)}
          </ul>
        </Section>
        <Section title={t("out")}>
          <ul className="divide-y divide-border">
            {row("ads", t("ads"), day.ads)}
            {expenses.map((e) => row(e.id, <>{t(`category.${e.category}`)}{e.content ? <span className="block text-xs font-normal text-muted-foreground">{e.content}</span> : null}</>, e.amount))}
            {row("total", ts("total"), day.out, true)}
          </ul>
        </Section>
      </div>
    </FormDrawer>
  );
}
