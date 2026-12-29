"use client";

/** Các bảng của trang Smax report (Theo kênh, Theo Telesales, Chuyển đổi) + helper dùng chung với view. */
import * as React from "react";
import { Table, Tooltip, type TableProps } from "antd";
import { useLocale, useTranslations } from "next-intl";

import { MetricList } from "@/components/common/metric-list";
import { SourceIcon } from "@/components/common/source-icon";
import { UserAvatar } from "@/components/common/user-avatar";
import { useIsMobile } from "@/hooks/use-is-mobile";
import {
  INBOX_CHANNELS,
  INBOX_STATUSES,
  statusTotal,
  sumChannels,
  UNASSIGNED,
  type ChannelCounts,
  type InboxChannel,
  type InboxCounts,
  type InboxReport,
  type InboxStatus,
} from "@/lib/smax-inbox";
import { formatPct } from "@/lib/percent";
import { cn } from "@/lib/utils";

type Avatars = Record<string, string | null>;

export const CHANNEL_LABEL: Record<InboxChannel, string> = { wa: "WhatsApp", ig: "Instagram" };

/** Số theo trạng thái của một kênh, hoặc cộng mọi kênh khi không lọc nguồn. */
export const pickChannel = (c: ChannelCounts, channel: InboxChannel | "") => (channel ? c[channel] : sumChannels(c));
/** Booking của khách mới = tổng Booking − Booking khách cũ. */
export const bookingNew = (c: InboxCounts) => c.booking - c.bookingOld;

// Màu trạng thái dùng chung cho thanh phân bổ + chấm chú thích.
export const STATUS_COLOR: Record<InboxStatus, string> = {
  booking: "var(--success)",
  potential: "var(--destructive)",
  followUp: "var(--info)",
  pending: "var(--warning)",
  spam: "var(--muted-foreground)",
};

export function useFormat() {
  const locale = useLocale();
  return {
    num: (v: number) => v.toLocaleString(locale),
    pct: (part: number, whole: number) => (whole ? formatPct(part / whole, locale) : "-"),
  };
}

/** Nhãn trạng thái kèm chấm màu (dùng trong lưới số điện thoại). */
function StatusLabel({ status }: { status: InboxStatus }) {
  const t = useTranslations("smaxReport");
  return (
    <span className="flex items-center gap-1">
      <span className="size-1.5 shrink-0 rounded-full" style={{ background: STATUS_COLOR[status] }} />
      <span className="truncate">{t(`status.${status}`)}</span>
    </span>
  );
}

/** Tên Telesales + avatar ("Chưa gán" mờ, không avatar). */
export function StaffName({ alias, name, avatars }: { alias: string; name: string; avatars?: Avatars }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2 whitespace-nowrap font-medium", alias === UNASSIGNED && "text-muted-foreground")}>
      {alias === UNASSIGNED ? null : <UserAvatar src={avatars?.[alias]} size={24} />}
      <span className="truncate">{name}</span>
    </span>
  );
}

/** Icon + tên kênh. `source` = value nguồn khách; dòng Khác / Tổng thì bỏ trống. */
export function ChannelName({ source, label }: { source?: "whatsapp" | "instagrams"; label: string }) {
  return <span className="inline-flex items-center gap-2 whitespace-nowrap">{source ? <SourceIcon source={source} className="size-4" /> : null}{label}</span>;
}
const CHANNEL_SOURCE = { wa: "whatsapp", ig: "instagrams" } as const;

type ChannelRow = { key: string; label: React.ReactNode; counts: InboxCounts; strong?: boolean };

/** Bảng theo kênh (mẫu "Inbox destination"): WA / IG / Tổng × trạng thái, ô kèm % theo dòng. */
export function ChannelTable({ scope, channel, loading }: { scope: ChannelCounts | null; channel: InboxChannel | ""; loading: boolean }) {
  const t = useTranslations("smaxReport");
  const { num, pct } = useFormat();
  const mobile = useIsMobile();
  // Lọc nguồn → chỉ còn dòng kênh đó (không cần dòng Tổng).
  const rows: ChannelRow[] = !scope
    ? []
    : channel
      ? [{ key: channel, label: <ChannelName source={CHANNEL_SOURCE[channel]} label={CHANNEL_LABEL[channel]} />, counts: scope[channel] }]
      : [
          ...INBOX_CHANNELS.map((c) => ({ key: c, label: <ChannelName source={CHANNEL_SOURCE[c]} label={CHANNEL_LABEL[c]} />, counts: scope[c] })),
          { key: "total", label: t("total"), counts: sumChannels(scope), strong: true },
        ];

  if (mobile)
    return (
      <MetricList
        className="-mx-4"
        loading={loading}
        rows={rows.map((r) => ({
          key: r.key,
          title: r.label,
          strong: r.strong,
          aside: (
            <span className="text-sm">
              <span className="font-semibold">{num(r.counts.conversations)}</span>{" "}
              <span className="text-xs text-muted-foreground">{t("card.newCustomers")}</span>
            </span>
          ),
          metrics: INBOX_STATUSES.map((s) => ({
            label: <StatusLabel status={s} />,
            value: num(r.counts[s]),
            sub: pct(r.counts[s], r.counts.conversations),
          })),
        }))}
      />
    );

  const columns: TableProps<ChannelRow>["columns"] = [
    { key: "label", title: t("channel"), render: (_, r) => <span className={cn(r.strong ? "font-semibold" : "font-medium")}>{r.label}</span> },
    ...INBOX_STATUSES.map((s) => ({
      key: s,
      title: t(`status.${s}`),
      align: "right" as const,
      render: (_: unknown, r: ChannelRow) => (
        <span className="whitespace-nowrap tabular-nums">
          <span className={cn(r.strong && "font-semibold")}>{num(r.counts[s])}</span>
          <span className="ml-1.5 text-xs text-muted-foreground">{pct(r.counts[s], r.counts.conversations)}</span>
        </span>
      ),
    })),
    {
      key: "all",
      title: t("total"),
      align: "right",
      render: (_, r) => <span className="font-semibold tabular-nums">{num(r.counts.conversations)}</span>,
    },
  ];

  return (
    <Table<ChannelRow>
      rowKey="key"
      columns={columns}
      dataSource={rows}
      pagination={false}
      size="middle"
      loading={loading}
      scroll={{ x: "max-content" }}
      rowClassName={(r) => (r.strong ? "bg-muted/40" : "")}
    />
  );
}

type StaffRow = { alias: string; name: string; sum: InboxCounts; all: number; bar: number };

/** Bảng theo Telesales: số theo trạng thái + thanh phân bổ; bấm dòng để lọc theo người đó. */
export function StaffTable({
  report,
  channel,
  avatars,
  loading,
  onPick,
}: {
  report: InboxReport | null;
  channel: InboxChannel | "";
  avatars?: Avatars;
  loading: boolean;
  onPick: (alias: string) => void;
}) {
  const t = useTranslations("smaxReport");
  const { num, pct } = useFormat();
  const mobile = useIsMobile();
  const rows: StaffRow[] = (report?.staff ?? [])
    .map((s) => {
      const sum = pickChannel(s.counts, channel);
      return { alias: s.alias, name: s.alias === UNASSIGNED ? t("unassigned") : s.name, sum, all: sum.conversations, bar: statusTotal(sum) };
    })
    // Nhiều hội thoại mới nhất lên đầu; "Chưa gán" luôn cuối.
    .sort((a, b) => Number(a.alias === UNASSIGNED) - Number(b.alias === UNASSIGNED) || b.all - a.all || b.sum.booking - a.sum.booking);

  const bar = (r: StaffRow) =>
    r.bar ? (
      <Tooltip title={INBOX_STATUSES.map((s) => `${t(`status.${s}`)}: ${num(r.sum[s])}`).join(" · ")}>
        <div className="flex h-2 w-full min-w-32 overflow-hidden rounded-full bg-muted">
          {INBOX_STATUSES.map((s) => (
            <div key={s} style={{ width: `${(r.sum[s] / r.bar) * 100}%`, background: STATUS_COLOR[s] }} />
          ))}
        </div>
      </Tooltip>
    ) : (
      <div className="h-2 w-full min-w-32 rounded-full bg-muted" />
    );
  const name = (r: StaffRow) => <StaffName alias={r.alias} name={r.name} avatars={avatars} />;

  if (mobile)
    return (
      <MetricList
        className="-mx-4"
        loading={loading}
        rows={rows.map((r) => ({
          key: r.alias,
          title: name(r),
          onClick: () => onPick(r.alias),
          aside: (
            <span className="text-sm">
              <span className="font-semibold">{num(r.all)}</span>{" "}
              <span className="text-xs text-muted-foreground">{t("card.newCustomers")}</span>
            </span>
          ),
          metrics: [
            { label: <StatusLabel status="booking" />, value: num(r.sum.booking), sub: pct(r.sum.booking, r.all) },
            { label: t("bookingNew"), value: num(bookingNew(r.sum)) },
            ...INBOX_STATUSES.slice(1).map((s) => ({ label: <StatusLabel status={s} />, value: num(r.sum[s]) })),
          ],
          footer: bar(r),
        }))}
      />
    );

  const columns: TableProps<StaffRow>["columns"] = [
    {
      key: "name",
      title: t("staff"),
      render: (_, r) => name(r),
    },
    // Cột New Booking ngay sau Booking (đã nằm trong số Booking).
    ...[...INBOX_STATUSES.slice(0, 1), "bookingNew" as const, ...INBOX_STATUSES.slice(1)].map((s) => ({
      key: s,
      title: s === "bookingNew" ? t("bookingNew") : t(`status.${s}`),
      align: "right" as const,
      render: (_: unknown, r: StaffRow) => <span className="tabular-nums">{num(s === "bookingNew" ? bookingNew(r.sum) : r.sum[s])}</span>,
    })),
    { key: "all", title: t("total"), align: "right", render: (_, r) => <span className="font-semibold tabular-nums">{num(r.all)}</span> },
    {
      key: "rate",
      title: t("bookingRate"),
      align: "right",
      render: (_, r) => <span className="tabular-nums">{pct(r.sum.booking, r.all)}</span>,
    },
    {
      key: "bar",
      title: t("distribution"),
      width: 200,
      render: (_, r) => bar(r),
    },
  ];

  return (
    <Table<StaffRow>
      rowKey="alias"
      columns={columns}
      dataSource={rows}
      pagination={false}
      size="middle"
      loading={loading}
      scroll={{ x: "max-content" }}
      onRow={(r) => ({ onClick: () => onPick(r.alias), className: "cursor-pointer" })}
    />
  );
}

type ConversionRow = { alias: string; name: string; fresh: number; old: number; booking: number; bookingNew: number; bookingOld: number; showUp: number; bookingShowUp: number };

/** Bảng chuyển đổi khách mới / khách cũ theo Telesales (cùng số với thẻ đầu trang); bấm dòng để lọc theo người đó. */
export function ConversionTable({
  report,
  channel,
  avatars,
  loading,
  onPick,
}: {
  report: InboxReport | null;
  channel: InboxChannel | "";
  avatars?: Avatars;
  loading: boolean;
  onPick: (alias: string) => void;
}) {
  const t = useTranslations("smaxConversion");
  const tr = useTranslations("smaxReport");
  const { num, pct } = useFormat();
  const mobile = useIsMobile();
  const rows: ConversionRow[] = (report?.staff ?? [])
    .map((s) => {
      const c = pickChannel(s.counts, channel);
      return {
        alias: s.alias,
        name: s.alias === UNASSIGNED ? tr("unassigned") : s.name,
        fresh: c.conversations,
        old: c.reEngaged,
        booking: c.booking,
        bookingNew: bookingNew(c),
        bookingOld: c.bookingOld,
        showUp: c.showUp,
        bookingShowUp: c.bookingShowUp,
      };
    })
    // Nhiều khách nhất lên đầu; "Chưa gán" luôn cuối.
    .sort((a, b) => Number(a.alias === UNASSIGNED) - Number(b.alias === UNASSIGNED) || b.fresh + b.old - (a.fresh + a.old));
  const name = (r: ConversionRow) => <StaffName alias={r.alias} name={r.name} avatars={avatars} />;
  const rated = (n: number, of: number, title: string) => (
    <span className="whitespace-nowrap tabular-nums">
      {num(n)}
      <span className="ml-1.5 text-xs text-muted-foreground" title={title}>
        {pct(n, of)}
      </span>
    </span>
  );

  if (mobile)
    return (
      <MetricList
        className="-mx-4"
        loading={loading}
        rows={rows.map((r) => ({
          key: r.alias,
          title: name(r),
          onClick: () => onPick(r.alias),
          aside: (
            <span className="text-sm">
              <span className="font-semibold">{num(r.fresh + r.old)}</span>{" "}
              <span className="text-xs text-muted-foreground">{t("total")}</span>
            </span>
          ),
          metrics: [
            { label: t("newCustomers"), value: num(r.fresh) },
            { label: t("oldCustomers"), value: num(r.old) },
            { label: t("bookingTotal"), value: num(r.booking) },
            { label: t("bookingNew"), value: num(r.bookingNew), sub: pct(r.bookingNew, r.fresh) },
            { label: t("bookingOld"), value: num(r.bookingOld), sub: pct(r.bookingOld, r.old) },
            { label: t("showUp"), value: num(r.showUp) },
            { label: t("showUpRate"), value: num(r.bookingShowUp), sub: pct(r.bookingShowUp, r.booking) },
          ],
        }))}
      />
    );

  const numCol = (key: "fresh" | "old" | "booking" | "showUp", title: string) => ({
    key,
    title,
    align: "right" as const,
    render: (_: unknown, r: ConversionRow) => <span className="tabular-nums">{num(r[key])}</span>,
  });

  const columns: TableProps<ConversionRow>["columns"] = [
    { key: "name", title: tr("staff"), render: (_, r) => name(r) },
    {
      key: "total",
      title: t("total"),
      align: "right",
      render: (_, r) => <span className="font-semibold tabular-nums">{num(r.fresh + r.old)}</span>,
    },
    numCol("fresh", t("newCustomers")),
    numCol("old", t("oldCustomers")),
    numCol("booking", t("bookingTotal")),
    {
      key: "bookingNew",
      title: <span title={t("rateNew")}>{t("bookingNew")}</span>,
      align: "right",
      render: (_, r) => rated(r.bookingNew, r.fresh, t("rateNew")),
    },
    {
      key: "bookingOld",
      title: <span title={t("rateOld")}>{t("bookingOld")}</span>,
      align: "right",
      render: (_, r) => rated(r.bookingOld, r.old, t("rateOld")),
    },
    numCol("showUp", t("showUp")),
    // Chỉ khách đặt lịch trong kỳ đã đến (không phải cột Đã đến, vốn gồm cả khách chỉ có tag purchase).
    {
      key: "showUpRate",
      title: <span title={t("rateShowUp")}>{t("showUpRate")}</span>,
      align: "right",
      render: (_, r) => rated(r.bookingShowUp, r.booking, t("rateShowUp")),
    },
  ];

  return (
    <Table<ConversionRow>
      rowKey="alias"
      columns={columns}
      dataSource={rows}
      pagination={false}
      size="middle"
      loading={loading}
      scroll={{ x: "max-content" }}
      onRow={(r) => ({ onClick: () => onPick(r.alias), className: "cursor-pointer" })}
    />
  );
}
