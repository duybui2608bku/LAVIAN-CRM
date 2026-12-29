"use client";

import * as React from "react";
import { Table, type TableProps } from "antd";
import { useTranslations } from "next-intl";

import { ICON_TONE, type IconTone } from "@/components/common/stat-card";
import { ratio } from "@/lib/reports";
import type { PersonalReport, PersonalStats } from "@/lib/telesales-personal";
import { cn } from "@/lib/utils";

const FILL = {
  primary: { card: "border-primary bg-primary text-primary-foreground", icon: "bg-primary-foreground/15 text-primary-foreground", sub: "text-primary-foreground/90" },
  success: { card: "border-success/25 bg-[color-mix(in_oklab,var(--success)_12%,var(--card))] text-success", icon: "bg-success/10 text-success", sub: "text-success" },
};

/** Ô số của trang Hiệu suất cá nhân: nhãn + icon góc phải → số → dòng tỉ lệ, chữ bằng nửa cỡ số. `fill` = ô tô nền nổi bật. */
export function KpiCard({ label, icon: Icon, iconTone = "primary", fill, value, sub, loading }: {
  label: string; icon: React.ElementType; iconTone?: IconTone; fill?: keyof typeof FILL; value: React.ReactNode; sub?: React.ReactNode; loading?: boolean;
}) {
  const look = fill ? FILL[fill] : null;
  return (
    <div className={cn("surface flex min-w-0 flex-col gap-1 p-3 sm:p-4 compact:p-3", look?.card)}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 pt-1 text-[14px]/snug font-semibold">{label}</p>
        <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg compact:size-7", look?.icon ?? ICON_TONE[iconTone])}>
          <Icon className="size-4" />
        </span>
      </div>
      <div className="text-[24px]/tight font-bold tracking-tight tabular-nums sm:text-[28px]/tight">
        {loading ? <span className="inline-block h-7 w-20 animate-pulse rounded-md bg-muted" /> : value}
      </div>
      {/* Luôn giữ chỗ 1 dòng: SMAX về sau không làm ô nhảy chiều cao. */}
      <p className={cn("min-h-[1.5em] text-[12px]/normal sm:text-[14px]/normal", look?.sub ?? "text-muted-foreground")}>{loading ? null : sub}</p>
    </div>
  );
}

type Row = { key: string; label: string; stats: PersonalStats };

/** Báo cáo lịch hẹn theo kênh: huỷ, đổi, đến chia lịch hẹn; mua chia khách đến. Dòng Khác chỉ hiện khi có lịch. */
export function VisitReport({ report, num, pct }: { report: PersonalReport | null; num: (v: number) => string; pct: (v: number | null) => string }) {
  const t = useTranslations("performance");
  const tt = useTranslations("telesales");
  const tr = useTranslations("smaxReport");
  const rows: Row[] = report ? [
    { key: "whatsapp", label: tt("source.whatsapp"), stats: report.sources.whatsapp },
    { key: "instagrams", label: tt("source.instagrams"), stats: report.sources.instagrams },
    ...(report.sources.other.scheduled ? [{ key: "other", label: tt("source.other"), stats: report.sources.other }] : []),
    { key: "total", label: tt("total"), stats: report.cur },
  ] : [];
  const col = (key: "cancelled" | "rescheduled" | "arrived" | "bought", title: string, of: "scheduled" | "arrived", color?: string) => ({
    key, title, align: "center" as const,
    render: (_: unknown, { stats }: Row) => (
      <div className="tabular-nums">
        <div className={cn("font-semibold", color)}>{num(stats[key])}</div>
        <div className="text-xs text-muted-foreground">{pct(ratio(stats[key], stats[of]))}</div>
      </div>
    ),
  });
  const columns: TableProps<Row>["columns"] = [
    { key: "label", title: tr("channel"), render: (_, r) => <span className={r.key === "total" ? "font-semibold" : "font-medium"}>{r.label}</span> },
    { key: "scheduled", title: t("scheduled"), align: "center", render: (_, r) => <span className="font-semibold tabular-nums">{num(r.stats.scheduled)}</span> },
    col("cancelled", t("outcome.cancelled"), "scheduled", "text-destructive"),
    col("rescheduled", t("outcome.rescheduled"), "scheduled", "text-warning"),
    col("arrived", t("outcome.arrived"), "scheduled"),
    col("bought", t("bought"), "arrived", "text-success"),
  ];
  return (
    <Table<Row> rowKey="key" columns={columns} dataSource={rows} pagination={false} size="small" scroll={{ x: "max-content" }}
      rowClassName={(r) => (r.key === "total" ? "bg-muted/40" : "")} />
  );
}
