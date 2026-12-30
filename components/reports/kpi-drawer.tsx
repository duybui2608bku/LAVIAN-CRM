"use client";

import * as React from "react";
import { DatePicker, InputNumber } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";

import { saveKpis } from "@/app/(app)/reports/actions";
import { FormDrawer } from "@/components/common/form-drawer";
import { MoneyInput } from "@/components/common/money-input";
import { Section } from "@/components/common/section";
import { TEAMS } from "@/components/reports/report-overview";
import { useIsTouch } from "@/hooks/use-is-mobile";
import { KPI_KEYS, kpiDef, targetsOf, type KpiKey, type KpiRow, type Targets } from "@/lib/report-kpi";
import { toast } from "@/lib/toast";

/** Form đặt KPI theo tháng (chỉ quản trị viên). Tháng chưa đặt hiện sẵn KPI của tháng gần nhất; xoá trống = thôi đặt. */
export function KpiDrawer({ rows, month: initial, onClose, onSaved }: {
  rows: readonly KpiRow[];
  /** Ngày 1 của tháng mở sẵn. */
  month: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("reports");
  const locale = useLocale();
  const touch = useIsTouch();
  const [month, setMonth] = React.useState(initial);
  const [edits, setEdits] = React.useState<{ [K in KpiKey]?: number | null }>({});
  const [pending, startTransition] = React.useTransition();
  const base: Targets = targetsOf(rows, month);

  const submit = () => {
    const changed = KPI_KEYS.filter((k) => k in edits && (edits[k] ?? null) !== (base[k] ?? null)).map((metric) => ({ metric, target: edits[metric] ?? null }));
    if (!changed.length) return onClose();
    startTransition(async () => {
      const { error } = await saveKpis(month, changed);
      if (error) return toast.error(error);
      toast.success(t("kpi.saved"));
      onSaved();
      onClose();
    });
  };

  const field = (key: KpiKey) => {
    const { unit, total, down } = kpiDef(key);
    const label = `${t(`metric.${key}`)}${total ? ` / ${t("kpi.month")}` : ""}${down ? " (≤)" : ""}`;
    const value = key in edits ? edits[key] : base[key];
    // 0 = không đặt.
    const set = (v: number | null) => setEdits((e) => ({ ...e, [key]: v || null }));
    return (
      <div key={key} className="grid grid-cols-[minmax(0,1fr)_170px] items-center gap-3">
        <span className="text-sm">{label}</span>
        {unit === "money" ? <MoneyInput ariaLabel={label} value={value ?? null} onChange={set} /> : (
          <InputNumber<number> className="w-full" aria-label={label} min={0} controls={false} inputMode="decimal"
            decimalSeparator={locale === "en" ? "." : ","} precision={unit === "count" ? 0 : undefined}
            suffix={unit === "pct" ? "%" : undefined}
            value={value == null ? null : unit === "pct" ? Math.round(value * 1e4) / 100 : value}
            onChange={(v) => set(v == null ? null : unit === "pct" ? Math.round(v * 100) / 1e4 : v)} />
        )}
      </div>
    );
  };

  return (
    <FormDrawer open title={t("kpi.title")} width={440} pending={pending} onSubmit={submit} onClose={onClose}>
      <div className="flex flex-col gap-6">
        <DatePicker picker="month" className="w-full" format="MM/YYYY" allowClear={false} inputReadOnly={touch} aria-label={t("kpi.month")}
          value={dayjs(month)} onChange={(d) => { if (d) { setMonth(d.format("YYYY-MM-01")); setEdits({}); } }} />
        {(["sales", "tele", "marketing"] as const).map((team) => (
          <Section key={team} icon={TEAMS[team].icon} title={TEAMS[team].name}>
            {KPI_KEYS.filter((k) => kpiDef(k).team === team).map(field)}
          </Section>
        ))}
      </div>
    </FormDrawer>
  );
}
