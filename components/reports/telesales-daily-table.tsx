"use client";

import * as React from "react";
import { Alert, Button, Table, Tooltip, type TableProps } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import { Download } from "lucide-react";

import { getPersonalDays } from "@/app/(app)/customers/performance/actions";
import { DataTable } from "@/components/common/data-table";
import { MetricList } from "@/components/common/metric-list";
import { GROUP_HEAD, groupLineClass, HEAD_GRAY } from "@/components/reports/column-tint";
import { DayLabel } from "@/components/reports/day-label";
import { PeriodFilter, thisMonth } from "@/components/reports/period-filter";
import { useTelesalesChannels } from "@/components/reports/use-telesales-channels";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { formatPct } from "@/lib/percent";
import { ratio } from "@/lib/reports";
import type { StaffSmax } from "@/lib/smax-inbox";
import type { PersonalStats } from "@/lib/telesales-personal";
import { cn } from "@/lib/utils";

/** `smax` null = không có số tin nhắn (đang tải, lỗi, hoặc tên không có tag). */
type Row = { date: string; stats: PersonalStats; smax: StaffSmax | null };
type Cell = { key: string; title: string; value: (r: Row) => number | null; strong?: boolean; smax?: boolean; pct?: boolean; color?: string };

/** Điện thoại: số ngày hiện sẵn, còn lại sau nút "Xem thêm". */
const DAYS_SHOWN = 7;

/** Dấu chấm phẩy: Excel tiếng Việt / Indonesia tách cột theo dấu này. BOM để Excel đọc đúng dấu tiếng Việt. */
function downloadCsv(name: string, lines: string[][]) {
  const text = lines.map((l) => l.map((v) => `"${v.replaceAll('"', '""')}"`).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Bảng Chi tiết từng ngày của trang Hiệu suất cá nhân: kỳ riêng (tháng, quý, tùy chọn), không theo ô ngày của trang. */
export function TelesalesDailyTable({ staff, reloads, smaxReady }: {
  /** Người đang xem; "" = cả đội. */
  staff: string;
  /** Tăng 1 mỗi lần bấm Tải lại. */
  reloads: number;
  /** Lượt SMAX của trang đã xong. */
  smaxReady: boolean;
}) {
  const t = useTranslations("performance");
  const tt = useTranslations("telesales");
  const tr = useTranslations("reports");
  const locale = useLocale();
  const mobile = useIsMobile();
  const [allDays, setAllDays] = React.useState(false);
  const [period, setPeriod] = React.useState(thisMonth);
  const { from, to } = period;

  const key = `${from}|${to}|${staff}|${reloads}`;
  const [result, setResult] = React.useState<{ key: string; data: Awaited<ReturnType<typeof getPersonalDays>> } | null>(null);
  React.useEffect(() => {
    let live = true;
    void getPersonalDays(from, to, staff || null)
      .catch((e: Error) => ({ report: null, error: e.message }))
      .then((data) => { if (live) setResult({ key, data }); });
    return () => { live = false; };
  }, [from, to, staff, key]);
  const loading = result?.key !== key; // số cũ vẫn hiện, mờ đi
  const channels = useTelesalesChannels(period, staff, reloads, smaxReady);
  const smax = loading ? null : channels; // không ghép số SMAX mới với số DB của kỳ / người cũ
  const days = result?.data.report?.days ?? [];
  const total = result?.data.report?.cur;

  const smaxDays = smax?.data ? smax.days ?? {} : null;
  const rows = days.map((d): Row => ({ date: d.date, stats: d, smax: smaxDays && (smaxDays[d.date] ?? { data: 0, followUp: 0 }) }));
  const sum = (key: keyof StaffSmax) => rows.reduce((n, r) => n + (r.smax?.[key] ?? 0), 0);
  const totalRow: Row | null = total && rows.length > 1
    ? { date: "", stats: total, smax: smaxDays && { data: sum("data"), followUp: sum("followUp") } }
    : null;

  const groups: { key: string; title: string; cells: Cell[] }[] = [
    { key: "messages", title: t("messages"), cells: [
      { key: "data", title: tt("col.data"), smax: true, value: (r) => r.smax?.data ?? null },
      { key: "followUp", title: tt("col.followUp"), smax: true, value: (r) => r.smax?.followUp ?? null },
      { key: "allMessages", title: tt("col.allMessages"), smax: true, strong: true, value: (r) => r.smax && r.smax.data + r.smax.followUp },
    ] },
    { key: "booking", title: t("group.booking"), cells: [
      { key: "newBookings", title: tt("card.newBookings"), value: (r) => r.stats.newBookings },
      { key: "oldBookings", title: tt("col.oldBookings"), value: (r) => r.stats.bookings - r.stats.newBookings },
      { key: "bookings", title: tt("card.bookings"), strong: true, value: (r) => r.stats.bookings },
    ] },
    { key: "results", title: t("group.results"), cells: [
      { key: "scheduled", title: t("scheduled"), value: (r) => r.stats.scheduled },
      { key: "arrived", title: t("outcome.arrived"), strong: true, color: "text-success", value: (r) => r.stats.arrived },
      { key: "sameDay", title: tt("card.arrivedSameDay"), value: (r) => r.stats.sameDay },
      { key: "bought", title: t("bought"), value: (r) => r.stats.bought },
      { key: "cancelled", title: t("outcome.cancelled"), value: (r) => r.stats.cancelled },
      { key: "rescheduled", title: t("outcome.rescheduled"), value: (r) => r.stats.rescheduled },
      { key: "notArrived", title: t("notArrived"), value: (r) => r.stats.upcoming + r.stats.overdue },
    ] },
  ];
  const rate: Cell = { key: "arrivedData", title: tt("col.arrivedData"), smax: true, strong: true, pct: true, color: "text-primary",
    value: (r) => ratio(r.stats.arrived, r.smax?.data ?? null) };
  const cells = [...groups.map((g) => g.cells), [rate]].flatMap((g) => g.map((c, i) => ({ ...c, className: groupLineClass(i === 0, c.strong) })));

  const text = (c: Cell, v: number) => (c.pct ? formatPct(v, locale) : v.toLocaleString(locale));
  const show = (c: Cell, r: Row) => {
    if (c.smax && !smax) return <span className="inline-block h-3 w-8 animate-pulse rounded bg-muted align-middle" />;
    if (c.smax && !r.smax) {
      return <Tooltip title={smax?.error ?? tt("noTag")}><span className="cursor-help text-muted-foreground">-</span></Tooltip>;
    }
    const v = c.value(r);
    return v ? <span className={cn("tabular-nums", c.color)}>{text(c, v)}</span> : <span className="text-muted-foreground">-</span>;
  };

  const exportCsv = () => {
    const line = (label: string, r: Row) => [label, ...cells.map((c) => {
      const v = c.value(r);
      return v == null ? "" : c.pct ? formatPct(v, locale) : String(v);
    })];
    downloadCsv(`telesales_${from}_${to}.csv`, [
      [t("date"), ...cells.map((c) => c.title)],
      ...rows.map((r) => line(dayjs(r.date).format("DD/MM/YYYY"), r)),
      ...(totalRow ? [line(tt("total"), totalRow)] : []),
    ]);
  };

  const header = (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 p-4 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3">
          <h3 className="text-sm font-semibold">{t("daily")}</h3>
          <span className="text-xs text-muted-foreground tabular-nums">
            {dayjs(from).format("DD/MM/YYYY")} – {dayjs(to).format("DD/MM/YYYY")} · {t("dayCount", { n: dayjs(to).diff(from, "day") + 1 })}
          </span>
        </div>
        <PeriodFilter value={period} ariaLabel={t("daily")} onChange={(p) => { setPeriod(p); setAllDays(false); }} />
        <Button className="ml-auto" icon={<Download className="size-4" />} disabled={loading || !smax || !rows.length} onClick={exportCsv}>
          {t("exportCsv")}
        </Button>
      </div>
      {result?.data.error ? <Alert type="error" showIcon title={result.data.error} className="mx-4! mb-4!" /> : null}
    </>
  );

  if (mobile) {
    const metrics = (r: Row) => cells.map((c) => ({ label: c.title, value: show(c, r) }));
    const latest = rows.toReversed(); // ngày mới nhất trước
    return (
      <section className="surface overflow-hidden">
        {header}
        <MetricList className="border-t border-border [&_dl]:grid-cols-2" loading={loading} empty={t("empty")} rows={[
          ...(totalRow ? [{ key: "total", title: tt("total"), strong: true, metrics: metrics(totalRow) }] : []),
          ...(allDays ? latest : latest.slice(0, DAYS_SHOWN)).map((r) => ({ key: r.date, title: <DayLabel date={r.date} />, metrics: metrics(r) })),
        ]} />
        {rows.length > DAYS_SHOWN ? (
          <div className="flex justify-center border-t border-border py-1">
            <Button type="link" aria-expanded={allDays} onClick={() => setAllDays(!allDays)}>
              {allDays ? tr("showLess") : tr("showMore", { n: rows.length - DAYS_SHOWN })}
            </Button>
          </div>
        ) : null}
      </section>
    );
  }

  const column = (c: (typeof cells)[number]) => ({
    key: c.key, title: c.title, align: "center" as const, width: 96, className: c.className, render: (_: unknown, r: Row) => show(c, r),
  });
  const columns: TableProps<Row>["columns"] = [
    { key: "date", title: t("date"), fixed: "left", width: 130, render: (_, r) => <DayLabel date={r.date} className="flex justify-between gap-3" /> },
    ...groups.map((g) => ({
      key: g.key, title: g.title, align: "center" as const, className: GROUP_HEAD,
      children: cells.filter((c) => g.cells.some((x) => x.key === c.key)).map(column),
    })),
    column(cells.at(-1)!),
  ];
  return (
    <section className="surface overflow-hidden">
      {header}
      {/* Cuộn trong bảng: hàng tiêu đề và dòng Tổng luôn thấy. */}
      <DataTable<Row> className={cn("rounded-none! border-0! shadow-none!", HEAD_GRAY)} rowKey="date" pageSize={0} scroll={{ y: "70vh" }}
        loading={loading} dataSource={rows} empty={t("empty")} columns={columns}
        summary={() => totalRow ? (
          <Table.Summary fixed>
            <Table.Summary.Row className="font-semibold">
              <Table.Summary.Cell index={0}>{tt("total")}</Table.Summary.Cell>
              {cells.map((c, i) => <Table.Summary.Cell key={c.key} index={i + 1} align="center" className={c.className}>{show(c, totalRow)}</Table.Summary.Cell>)}
            </Table.Summary.Row>
          </Table.Summary>
        ) : null} />
    </section>
  );
}
