"use client";

import * as React from "react";
import Link from "next/link";
import { Button, Modal, Table, Tooltip } from "antd";
import { useLocale, useTranslations } from "next-intl";
import { ChevronRight, ListTodo } from "lucide-react";

import { Section } from "@/components/common/section";
import type { StaffRef } from "@/components/common/user-avatar";
import { useMoney } from "@/hooks/use-money";
import type { DateRange } from "@/lib/date-presets";
import { COMMISSION_TIERS, SAME_DAY_BONUS, type Income, type KpiValues } from "@/lib/telesales-kpi";
import { cn } from "@/lib/utils";

export type IncomeRow = StaffRef & { values: KpiValues; sameDay: number; income: Income };

/** Cộng từng người. `commission` null = chưa ai có số tin nhắn; `partial` = có khách đến mà chưa có số tin nhắn nên còn thiếu. */
export function sumIncome(rows: readonly IncomeRow[]) {
  const known = rows.filter((r) => r.income.commission != null);
  return {
    commission: rows.length && !known.length ? null : known.reduce((n, r) => n + r.income.commission!, 0),
    bonus: rows.reduce((n, r) => n + r.income.bonus, 0),
    partial: rows.some((r) => r.income.commission == null && r.values.arrived),
  };
}

/** Hoa hồng & thưởng tạm tính của tháng, kèm modal cách tính. `who` trống = Telesales xem số của mình. */
export function IncomeCard({ rows, sum, who, loading, rate }: {
  /** Các dòng trong modal. */
  rows: readonly IncomeRow[];
  sum: ReturnType<typeof sumIncome>;
  who?: string | null;
  loading: boolean;
  rate: (v: number) => string;
}) {
  const t = useTranslations("performance.income");
  const tk = useTranslations("performance.kpi.metric");
  const tt = useTranslations("telesales.col");
  const locale = useLocale();
  const money = useMoney();
  const [open, setOpen] = React.useState(false);
  const { commission, bonus, partial } = sum;
  const show = (v: number | null) => (loading ? "…" : v == null ? <Tooltip title={t("noData")}><span className="cursor-help">—</span></Tooltip> : money(v));
  const right = { align: "right" as const, className: "tabular-nums whitespace-nowrap" };

  return (
    <section className="flex flex-col gap-3 rounded-xl bg-linear-to-br from-[color-mix(in_oklab,var(--primary)_70%,black)] to-primary p-4 text-white sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">{t("title")}</h2>
        <Button size="small" ghost onClick={() => setOpen(true)}>{t("how")}</Button>
      </div>
      <div>
        <p className="text-2xl font-semibold tabular-nums">{show(commission == null ? null : commission + bonus)}</p>
        <p className="text-xs text-white/80">{who ? t("estimate", { who }) : t("modal")}</p>
        {!loading && partial && commission != null ? <p className="mt-1 text-xs text-white/80">{t("partial")}</p> : null}
      </div>
      <dl className="mt-auto grid grid-cols-2 gap-3 border-t border-white/25 pt-3">
        {([["commission", commission], ["bonus", bonus]] as const).map(([key, v]) => (
          <div key={key}>
            <dt className="text-xs text-white/80">{t(key)}</dt>
            <dd className="font-semibold tabular-nums">{show(v)}</dd>
          </div>
        ))}
      </dl>

      <Modal open={open} centered width={760} title={t("modal")} footer={null} onCancel={() => setOpen(false)}>
        <div className="flex flex-col gap-3">
          <p className="text-xs text-muted-foreground">{t("rule", { bonus: money(SAME_DAY_BONUS) })}</p>
          <Table size="small" pagination={false} rowKey="key" dataSource={COMMISSION_TIERS.toReversed()} columns={[
            { title: tk("arrivedRate"), render: (_, r) => t(`tier.${r.key}`) },
            { title: t("perVisit"), ...right, render: (_, r) => money(r.amount) },
          ]} />
          <p className="text-xs text-muted-foreground">{t("note")}</p>
          <Table<IncomeRow> size="small" pagination={false} rowKey="id" loading={loading} dataSource={[...rows]} scroll={{ x: "max-content" }} columns={[
            ...(who == null ? [] : [{ title: tt("staff"), render: (_: unknown, r: IncomeRow) => r.user_name }]),
            { title: tk("arrivedRate"), ...right, render: (_, r) => (r.values.arrivedRate == null ? "—" : rate(r.values.arrivedRate)) },
            { title: tk("arrived"), ...right, render: (_, r) => (r.values.arrived ?? 0).toLocaleString(locale) },
            { title: t("rate"), ...right, render: (_, r) => show(r.income.rate) },
            { title: t("commission"), ...right, render: (_, r) => show(r.income.commission) },
            { title: t("sameDay"), ...right, render: (_, r) => r.sameDay.toLocaleString(locale) },
            { title: t("bonus"), ...right, render: (_, r) => money(r.income.bonus) },
          ]} />
        </div>
      </Modal>
    </section>
  );
}

const TODO_ROWS = [
  { key: "late", dot: "bg-destructive", href: "/customers/bookings", month: true },
  { key: "confirm", dot: "bg-warning", href: "/customers/bookings", month: false },
  { key: "followUp", dot: "bg-primary", href: "/customers/potential", month: true },
  // Trả lời khách làm trên SMAX, CRM không có danh sách để mở.
  { key: "reply", dot: "bg-pink", href: null, month: true },
] as const;

/** Việc cần làm: bấm dòng để mở đúng danh sách khách, đã lọc theo người và tháng đang xem. */
export function TodoCard({ counts, loading, replyLoading, staff, range }: {
  counts: Record<(typeof TODO_ROWS)[number]["key"], number | undefined>;
  loading: boolean;
  replyLoading: boolean;
  /** "" = cả đội. */
  staff: string;
  range: DateRange;
}) {
  const t = useTranslations("performance.todo");
  const locale = useLocale();
  return (
    <Section className="surface p-4" icon={ListTodo} title={t("title")}>
      <ul className="flex flex-1 flex-col divide-y divide-border">
        {TODO_ROWS.map(({ key, dot, href, month }) => {
          const row = (
            <>
              <span className={cn("size-2 shrink-0 rounded-full", dot)} />
              <span className="min-w-0 flex-1">{t(key)}</span>
              <span className="font-semibold tabular-nums">
                {(key === "reply" ? replyLoading : loading) ? <span className="block h-4 w-8 animate-pulse rounded bg-muted" /> : counts[key]?.toLocaleString(locale) ?? "—"}
              </span>
              <ChevronRight className={cn("size-4 text-muted-foreground", !href && "invisible")} aria-hidden />
            </>
          );
          const cls = "flex items-center gap-3 py-2.5 text-sm";
          return (
            <li key={key}>
              {href
                ? <Link className={cn(cls, "text-inherit! hover:text-primary!")} href={`${href}?${new URLSearchParams({ todo: key, ...(staff && { staff }), ...(month && range) })}`}>{row}</Link>
                : <div className={cls}>{row}</div>}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
