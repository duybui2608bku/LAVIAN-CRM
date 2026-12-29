"use client";

import * as React from "react";
import Link from "next/link";
import { Table, type TableProps } from "antd";
import { useTranslations } from "next-intl";
import { ArrowUpRight, CalendarX2, PhoneMissed, Timer } from "lucide-react";

import type { FakeBookings } from "@/app/(app)/customers/performance/actions";
import { ICON_TONE, type IconTone } from "@/components/common/stat-card";
import { ChannelName } from "@/components/customers/smax-report-tables";
import { ratio } from "@/lib/reports";
import type { ReplyStats } from "@/lib/smax-inbox";
import type { PersonalReport, PersonalStats } from "@/lib/telesales-personal";
import { cn } from "@/lib/utils";

/** Năng suất làm việc: thời gian trả lời khách mới, quá hạn liên hệ lại trong kỳ, Booking ảo. `canCheck` = mở được trang Kiểm tra booking. */
export function Productivity({ reply, replyLoading, late, fakes, canCheck, num, pct }: {
  reply: ReplyStats | null; replyLoading: boolean; late: number | null; fakes: FakeBookings | null; canCheck: boolean;
  num: (v: number) => string; pct: (v: number | null) => string;
}) {
  const t = useTranslations("performance");
  const duration = (s: number) =>
    s < 60 ? t("sec", { s }) : s < 3600 ? t("minSec", { m: Math.floor(s / 60), s: s % 60 }) : t("hourMin", { h: Math.floor(s / 3600), m: Math.floor((s % 3600) / 60) });
  const rows: { key: string; label: string; icon: React.ElementType; tone: IconTone; value: string; sub: string | null; href?: string; loading?: boolean }[] = [
    { key: "reply", label: t("reply"), icon: Timer, tone: "info", loading: replyLoading, value: reply?.seconds == null ? "—" : duration(reply.seconds),
      sub: reply ? t("replyCount", { n: num(reply.count) }) : null },
    { key: "late", label: t("followUpLate"), icon: PhoneMissed, tone: "warning", value: late == null ? "—" : num(late), sub: t("followUpLateSub"), href: "/customers/potential" },
    { key: "fake", label: t("fakeBookings"), icon: CalendarX2, tone: "destructive", value: fakes?.checked ? num(fakes.fake) : "—",
      sub: fakes ? t("fakeSub", { pct: pct(ratio(fakes.fake, fakes.checked)), n: num(fakes.checked) }) : null, href: canCheck ? "/customers/bookings/check" : undefined },
  ];
  return (
    <ul className="flex flex-1 flex-col divide-y divide-border">
      {rows.map(({ key, label, icon: Icon, tone, value, sub, href, loading }) => (
        <li key={key} className="flex flex-1 items-center gap-3 py-3 first:pt-0 last:pb-0">
          <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", ICON_TONE[tone])}><Icon className="size-4" /></span>
          <div className="min-w-0 flex-1">
            {href
              ? <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium hover:text-primary hover:underline">{label}<ArrowUpRight className="size-3.5" /></Link>
              : <p className="text-sm font-medium">{label}</p>}
            <p className="text-xs text-muted-foreground">{loading ? "\u00a0" : sub}</p>
          </div>
          <span className="shrink-0 text-lg font-semibold tabular-nums">
            {loading ? <span className="block h-6 w-20 animate-pulse rounded-md bg-muted" /> : value}
          </span>
        </li>
      ))}
    </ul>
  );
}

type Row = { key: string; label: React.ReactNode; stats: PersonalStats };

/** Báo cáo lịch hẹn theo kênh: huỷ, đổi, đến chia lịch hẹn; mua chia khách đến. Dòng Khác chỉ hiện khi có lịch. */
export function VisitReport({ report, num, pct }: { report: PersonalReport | null; num: (v: number) => string; pct: (v: number | null) => string }) {
  const t = useTranslations("performance");
  const tt = useTranslations("telesales");
  const tr = useTranslations("smaxReport");
  const rows: Row[] = report ? [
    { key: "whatsapp", label: <ChannelName source="whatsapp" label={tt("source.whatsapp")} />, stats: report.sources.whatsapp },
    { key: "instagrams", label: <ChannelName source="instagrams" label={tt("source.instagrams")} />, stats: report.sources.instagrams },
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
