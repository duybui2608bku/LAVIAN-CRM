"use client";

import * as React from "react";
import { InputNumber, Modal, Select } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";

import { saveTelesalesKpis } from "@/app/(app)/customers/performance/actions";
import type { StaffRef } from "@/components/common/user-avatar";
import { KPI_METRICS, kpiTargets, type KpiMetric, type KpiTargetRow } from "@/lib/telesales-kpi";
import { toast } from "@/lib/toast";

/** Đặt KPI của tháng cho cả đội hoặc từng người (chỉ quản trị viên). Tháng chưa đặt hiện sẵn KPI của tháng gần nhất; xoá trống = thôi đặt. */
export function TelesalesKpiModal({ rows, month, staff, initialStaff, onClose, onSaved }: {
  rows: readonly KpiTargetRow[];
  month: string;
  staff: readonly StaffRef[];
  /** "" = cả đội. */
  initialStaff: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("performance.kpi");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [staffId, setStaffId] = React.useState(initialStaff);
  const [edits, setEdits] = React.useState<Partial<Record<KpiMetric, number | null>>>({});
  const [pending, startTransition] = React.useTransition();
  const base = kpiTargets(rows, staffId || null, month);

  const submit = () => {
    const changed = KPI_METRICS.filter((k) => k in edits && (edits[k] ?? null) !== (base[k] ?? null)).map((metric) => ({ metric, target: edits[metric] ?? null }));
    if (!changed.length) return onClose();
    startTransition(async () => {
      const { error } = await saveTelesalesKpis(month, staffId || null, changed);
      if (error) return void toast.error(error);
      toast.success(t("saved"));
      onSaved();
      onClose();
    });
  };

  return (
    <Modal open centered width={440} title={t("set")} onCancel={onClose} okText={t("save")} cancelText={tc("cancel")} onOk={submit} confirmLoading={pending}>
      <div className="flex flex-col gap-3">
        <p className="text-xs text-muted-foreground">{t("month")} {dayjs(month).format("MM/YYYY")}</p>
        <Select className="w-full" value={staffId} disabled={pending} aria-label={t("set")} showSearch={{ optionFilterProp: "label" }}
          onChange={(id) => { setStaffId(id); setEdits({}); }}
          options={[{ value: "", label: t("wholeTeam") }, ...staff.map((s) => ({ value: s.id, label: s.user_name }))]} />
        {KPI_METRICS.map((key) => {
          const pct = key === "arrivedRate";
          const label = `${t(`metric.${key}`)}${pct ? " (%)" : ""}`;
          const value = key in edits ? edits[key] : base[key];
          return (
            <label key={key} className="grid grid-cols-[minmax(0,1fr)_130px] items-center gap-3 text-sm">
              {label}
              {/* 0 = không đặt. Tỉ lệ lưu dạng 0,15. */}
              <InputNumber<number> className="w-full" min={0} max={pct ? 100 : 1e6} controls={false} inputMode="decimal" disabled={pending}
                decimalSeparator={locale === "en" ? "." : ","} precision={pct ? undefined : 0}
                value={value == null ? null : pct ? Math.round(value * 1e4) / 100 : value}
                onChange={(v) => setEdits((e) => ({ ...e, [key]: v ? (pct ? Math.round(v * 100) / 1e4 : v) : null }))} />
            </label>
          );
        })}
      </div>
    </Modal>
  );
}
