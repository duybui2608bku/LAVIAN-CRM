"use client";

import * as React from "react";
import { Alert, Button, DatePicker, type TableProps } from "antd";
import dayjs from "dayjs";
import { useTranslations } from "next-intl";
import { ChartColumn, HandCoins, Megaphone, NotebookText, PencilLine, Wallet } from "lucide-react";

import { getFinance, saveReceipts, type FinanceReport } from "@/app/(app)/finance/actions";
import { DASH, StatusTag } from "@/components/common/cells";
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
import { formatRupiah } from "@/lib/currency";
import { RECEIPT_METHODS, type ReceiptMethod, type ReconcileRow, type ReconcileStatus } from "@/lib/reconcile";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const NUM = "tabular-nums whitespace-nowrap";
const STATUS_COLOR: Record<ReconcileStatus, string> = { missing: "default", match: "green", short: "red", over: "orange" };

/** Báo cáo tài chính: 5 ô số và bảng Đối chiếu tiền thu (lib/reconcile.ts). Chỉ nhập thực nhận theo ngày. */
export function FinanceView() {
  const t = useTranslations("finance");
  const ts = useTranslations("salesReport");
  const fmtMoney = useMoney();
  const [range, setRange] = React.useState(() => initialRange("thisMonth"));
  const [report, setReport] = React.useState<Awaited<ReturnType<typeof getFinance>> | null>(null);
  const [pending, startTransition] = React.useTransition();
  const requestId = React.useRef(0);
  const [editing, setEditing] = React.useState(false);

  const load = React.useCallback(() => {
    const current = ++requestId.current;
    startTransition(async () => {
      const next = await getFinance(range.from, range.to);
      if (current === requestId.current) setReport(next);
    });
  }, [range]);
  React.useEffect(load, [load]);

  const data = report?.data ?? null;
  const loading = !report;
  const toCheck = data?.rows.filter((r) => r.status === "short" || r.status === "over").length ?? 0;

  const stat = (label: string, icon: React.ElementType, value: number | null | undefined, iconTone?: React.ComponentProps<typeof StatCard>["iconTone"]) =>
    <StatCard label={label} icon={icon} iconTone={iconTone} loading={loading} value={value == null ? "—" : <FitMoney value={value} />} />;

  const money = (key: "ledger" | "pendingStart" | "pendingEnd" | "fee" | "expected" | "received") => ({
    key, title: t(key), align: "right" as const, className: NUM,
    render: (_: unknown, r: ReconcileRow) => { const v = r[key]; return v == null ? DASH : fmtMoney(v); },
  });
  const columns: TableProps<ReconcileRow>["columns"] = [
    { key: "method", title: t("method"), fixed: "left", render: (_, r) => (r.method === "total" ? ts("total") : t(`receipt.${r.method}`)) },
    money("ledger"), money("pendingStart"), money("pendingEnd"), money("fee"), money("expected"), money("received"),
    {
      key: "diff", title: t("diff"), align: "right", className: NUM,
      render: (_, { diff }) => diff == null ? DASH
        : <span className={diff < 0 ? "text-destructive" : diff > 0 ? "text-warning" : "text-success"}>{diff > 0 ? "+" : ""}{fmtMoney(diff)}</span>,
    },
    {
      key: "status", title: t("statusLabel"), align: "right",
      render: (_, r) => <StatusTag color={STATUS_COLOR[r.status]} label={r.status === "missing" ? t("missing", { n: r.missingDays }) : t(`status.${r.status}`)} />,
    },
  ];

  return (
    <>
      <ReportToolbar range={range} onRangeChange={setRange} pending={pending} onReload={load}
        end={<Button type="primary" icon={<PencilLine className="size-4" />} disabled={!data || pending} onClick={() => setEditing(true)}>{t("enter")}</Button>} />

      {report?.error ? <Alert type="error" showIcon title={report.error} /> : null}
      {report?.adsError ? <Alert type="warning" showIcon title={report.adsError} /> : null}

      <div className={cn("fade-load flex flex-col gap-4", pending && report && "is-loading")}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 compact:gap-2 max-lg:[&>:last-child]:col-span-2">
          {stat(ts("value"), ChartColumn, data?.value)}
          {stat(ts("paid"), Wallet, data?.paid, "success")}
          {stat(ts("dueNow"), NotebookText, data?.due, "warning")}
          {stat(ts("collected"), HandCoins, data?.total.ledger, "success")}
          {stat(t("ads"), Megaphone, data?.ads, "pink")}
        </div>

        <Section title={t("reconcile")} extra={toCheck ? <StatusTag color="red" label={t("toCheck", { n: toCheck })} /> : null}>
          <DataTable<ReconcileRow> className={HEAD_GRAY} rowKey="method" pageSize={0} loading={loading} empty={ts("empty")} columns={columns}
            dataSource={data ? [...data.rows, data.total] : []} rowClassName={(r) => (r.method === "total" ? "font-semibold" : "")} />
        </Section>
      </div>

      {editing && data ? <ReceiptDrawer data={data} onClose={() => setEditing(false)} onSaved={load} /> : null}
    </>
  );
}

type Draft = { received: number | null; fee: number | null; pending: number | null };
const FIELDS = ["received", "fee", "pending"] as const;

/** Nhập tiền thật về của 1 ngày. Mở ra ở ngày sớm nhất trong kỳ có thu mà chưa nhập. Để trống cả phương thức = chưa nhập. */
function ReceiptDrawer({ data, onClose, onSaved }: { data: FinanceReport; onClose: () => void; onSaved: () => void }) {
  const t = useTranslations("finance");
  const touch = useIsTouch();
  const savedOf = (day: string) => Object.fromEntries(RECEIPT_METHODS.map((m) => {
    const r = data.receipts.find((x) => x.day === day && x.method === m);
    return [m, { received: r?.received ?? null, fee: r?.fee || null, pending: r?.pending || null }];
  })) as Record<ReceiptMethod, Draft>;
  const [day, setDay] = React.useState(() => data.ledger.find((d) => RECEIPT_METHODS.some((m) =>
    d[m] && !data.receipts.some((r) => r.day === d.day && r.method === m)))?.day ?? data.to);
  const [draft, setDraft] = React.useState(() => savedOf(day));
  const [pending, start] = React.useTransition();
  const ledger = data.ledger.find((d) => d.day === day);

  const submit = () => start(async () => {
    const rows = RECEIPT_METHODS.filter((m) => FIELDS.some((f) => draft[m][f] != null))
      .map((method) => ({ method, received: draft[method].received ?? 0, fee: draft[method].fee ?? 0, pending: draft[method].pending ?? 0 }));
    const { error } = await saveReceipts(day, rows);
    if (error) return void toast.error(error);
    toast.success(t("saved"));
    onSaved();
    onClose();
  });

  return (
    <FormDrawer open title={t("enter")} pending={pending} onSubmit={submit} onClose={onClose}>
      <div className="flex flex-col gap-6">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("date")}
          <DatePicker className="w-full" format="DD/MM/YYYY" allowClear={false} inputReadOnly={touch} value={dayjs(day)}
            minDate={dayjs(data.from)} maxDate={dayjs(data.to)}
            onChange={(d) => { if (d) { const next = d.format("YYYY-MM-DD"); setDay(next); setDraft(savedOf(next)); } }} />
        </label>
        {RECEIPT_METHODS.map((m) => (
          <Section key={m} title={t(`receipt.${m}`)}
            extra={<span className={cn(NUM, "text-sm")}><span className="text-muted-foreground">{t("ledger")}</span> {formatRupiah(ledger?.[m] ?? 0)}</span>}>
            {/* Tiền mặt không có phí và tiền chờ về. */}
            {(m === "cash" ? (["received"] as const) : FIELDS).map((f) => (
              <label key={f} className="flex flex-col gap-1.5 text-sm font-medium">
                {t(f === "pending" ? "pendingDay" : f)}
                {/* Ngày hoàn nhiều hơn thu thì thực nhận âm. */}
                <MoneyInput min={f === "received" ? -99_999_999_999_999 : 0} value={draft[m][f]} onChange={(v) => setDraft((d) => ({ ...d, [m]: { ...d[m], [f]: v } }))} />
              </label>
            ))}
          </Section>
        ))}
      </div>
    </FormDrawer>
  );
}
