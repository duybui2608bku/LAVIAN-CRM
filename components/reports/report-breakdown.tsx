"use client";

import { useState } from "react";
import { Empty, Select } from "antd";
import { PieChart } from "lucide-react";
import { useTranslations } from "next-intl";

import type { Report } from "@/app/(app)/reports/actions";
import { useCurrency } from "@/components/common/currency";
import { UserAvatar } from "@/components/common/user-avatar";
import { Donut, type DonutSlice } from "@/components/reports/donut";
import { BOOKING_SOURCES } from "@/lib/telesales-report";
import { convertMoney, formatFromIdr, IDR_CURRENCY } from "@/lib/currency";

const MODES = ["sources", "sales", "tours", "customers"] as const;
type Mode = (typeof MODES)[number];
const chart = (i: number) => "var(--chart-" + i + ")";

export function ReportBreakdown({ report, small }: { report: Report | null; small?: boolean }) {
  const t = useTranslations("reports");
  const { currency, rate } = useCurrency();
  const ts = useTranslations("salesReport");
  const tt = useTranslations("tour");
  const tm = useTranslations("masterReport");
  const tele = useTranslations("telesales");
  const [selected, setSelected] = useState<Mode>("sources");
  const mode = selected === "tours" && report && !report.master ? "sources" : selected;
  const bookings = report?.bookings;
  const kinds = report?.master?.cur.kinds;
  const sales = report?.salesTeam?.sellers ?? report?.sales?.map((r) => ({
    id: r.profile?.id, name: r.profile?.user_name, avatar_url: r.profile?.avatar_url, collected: r.collected,
  }));
  const slices = (): DonutSlice[] => {
    switch (mode) {
      case "sources":
        return bookings ? BOOKING_SOURCES.map((key) => ({
          key, label: tele(`source.${key}`), value: bookings.sources[key],
          color: key === "instagrams" ? chart(5) : key === "whatsapp" ? chart(3) : "var(--muted-foreground)",
        })) : [];
      case "customers":
        return bookings ? (["fresh", "returning", "unknown"] as const)
          .filter((key) => key !== "unknown" || bookings.customers.unknown)
          .map((key, i) => ({ key, label: t(`breakdown.${key}`), value: bookings.customers[key], color: chart([1, 3, 4][i]) })) : [];
      case "tours":
        return kinds ? (["new", "retouch", "laser", "plasma", "debt"] as const)
          .filter((key) => key !== "debt" || kinds.debt)
          .map((key, i) => ({ key, label: tt(`detail_${key}`), value: kinds[key], color: chart([1, 3, 4, 5, 2][i]) })) : [];
      case "sales":
        return (sales ?? []).filter((s) => s.collected !== 0).sort((a, b) => b.collected - a.collected)
          .map((s, i) => ({
            key: s.id ?? "none", label: s.name || ts("unassigned"), value: s.collected,
            color: i < 5 ? chart(i + 1) : `hsl(${(i * 137.5) % 360} 60% 48%)`,
            avatar: s.id ? <UserAvatar src={s.avatar_url} size={20} /> : null,
          }));
    }
  };
  const list = slices();
  const negative = list.some((s) => s.value < 0);
  return (
    <section className="surface flex min-w-0 flex-col gap-2 p-4">
      <div className="flex items-center gap-2">
        <PieChart className="size-4 shrink-0 text-primary" />
        <Select<Mode> aria-label={t("breakdown.title")} className="min-w-0 flex-1 font-medium"
          variant="borderless" popupMatchSelectWidth={false} value={mode} onChange={setSelected}
          options={MODES.map((value) => ({
            value, label: t(`breakdown.${value}`), disabled: value === "tours" && !report?.master,
          }))} />
      </div>
      {!report ? <div className="h-60 animate-pulse rounded-lg bg-muted/60" /> : !list.some((s) => s.value) ? (
        <Empty className="my-auto" image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("noData")} />
      ) : negative ? (
        <>
          <p className="text-xs text-muted-foreground">{t("breakdown.negative")}</p>
          <ul className="max-h-48 space-y-2 overflow-auto">
            {list.map((s) => (
              <li key={s.key} className="flex items-center gap-1 text-xs">
                {s.avatar}<span className="min-w-0 flex-1 truncate" title={s.label}>{s.label}</span>
                <span className="tabular-nums">{formatFromIdr(s.value, { currency, rate })}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <Donut compact small={small} slices={mode === "sales" ? list.map((s) => ({ ...s, value: Math.round(convertMoney(s.value, IDR_CURRENCY, currency, rate)!) })) : list}
          ariaLabel={t(`breakdown.${mode}`)} currency={mode === "sales"}
          label={mode === "sales" ? currency : mode === "tours" ? tm("unit") : t("metric.bookings")} />
      )}
    </section>
  );
}
