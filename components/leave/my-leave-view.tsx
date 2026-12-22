"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Button, type TableProps } from "antd";
import { CalendarDays, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { cancelLeave } from "@/app/(app)/leave/actions";
import { DateTimeCell } from "@/components/common/cells";
import { ConfirmAction } from "@/components/common/confirm-action";
import { DataTable } from "@/components/common/data-table";
import { DateRangeFilter } from "@/components/common/date-range-filter";
import { CreateLeaveDrawer, LeaveCard, LeaveFlags, LeaveKindLabel, LeaveRangeText, LeaveStatusTag } from "@/components/leave/leave-shared";
import { Page, PageToolbar } from "@/components/layout/page";
import { useRangeNav } from "@/hooks/use-range-nav";
import type { DateRange } from "@/lib/date-presets";
import { daysInYear } from "@/lib/leave";
import { toast } from "@/lib/toast";
import type { LeaveRequest } from "@/types/leave";

type Span = Pick<LeaveRequest, "start_date" | "end_date" | "period">;

/** Ô số liệu nhỏ đầu trang. */
function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="surface flex min-w-0 flex-col gap-0.5 px-4 py-3 sm:min-w-40">
    <span className="text-xs text-muted-foreground">{label}</span>
    <span className="text-xl font-semibold tabular-nums">{value}</span>
  </div>;
}

/** Trang "Đơn nghỉ phép" của nhân viên: tạo đơn, xem trạng thái + ghi chú duyệt, huỷ đơn còn chờ. */
export function MyLeaveView({ rows, range, year, approved, pendingCount }: {
  rows: LeaveRequest[];
  range: DateRange;
  year: number;
  approved: Span[];
  pendingCount: number;
}) {
  const t = useTranslations("leave");
  const { range: shownRange, pending: loading, goRange } = useRangeNav("/leave", range);
  const [creating, setCreating] = useState(false);
  const [pending, start] = useTransition();

  const cancel = (id: string) => start(async () => {
    const res = await cancelLeave(id);
    if (res.error) return void toast.error(res.error);
    toast.success(t("cancelled"));
  });

  const cancelButton = (r: LeaveRequest, size: "small" | "middle") => r.status === "pending" &&
    <ConfirmAction title={t("cancelConfirm")} onConfirm={() => cancel(r.id)}>
      <Button size={size} danger disabled={pending}>{t("cancel")}</Button>
    </ConfirmAction>;

  const columns: TableProps<LeaveRequest>["columns"] = [
    { title: t("kind"), width: 140, render: (_, r) => <LeaveKindLabel kind={r.kind} /> },
    { title: t("dates"), render: (_, r) => <LeaveRangeText r={r} /> },
    { title: t("reason"), render: (_, r) => <div className="max-w-xs truncate" title={r.reason}>{r.reason}</div> },
    { title: t("status"), width: 220, render: (_, r) => <div className="flex flex-col items-start gap-1">
      <LeaveStatusTag status={r.status} />
      <LeaveFlags r={r} />
      {r.review_note && <span className="max-w-56 text-xs text-muted-foreground">{r.review_note}</span>}
    </div> },
    { title: t("sentAt"), width: 110, render: (_, r) => <DateTimeCell value={r.created_at} /> },
    { key: "actions", width: 90, align: "right", render: (_, r) => cancelButton(r, "small") },
  ];

  return <Page>
    <PageToolbar>
      <Button type="primary" className="max-sm:col-span-1" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>{t("create")}</Button>
      <DateRangeFilter className="max-sm:order-last" value={shownRange} onChange={goRange} />
      <Link href="/leave/calendar" prefetch={false} className="max-sm:col-span-1">
        <Button className="max-sm:w-full" icon={<CalendarDays className="size-4" />}>{t("viewCalendar")}</Button>
      </Link>
    </PageToolbar>
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-3">
      <Stat label={t("usedThisYear", { year })} value={t("days", { n: daysInYear(approved, year) })} />
      <Stat label={t("status_pending")} value={pendingCount} />
    </div>
    <DataTable<LeaveRequest> columns={columns} dataSource={rows} loading={loading} empty={t("emptyMine")}
      mobileCard={(r) => <LeaveCard r={r} actions={cancelButton(r, "middle")} />} />
    {creating && <CreateLeaveDrawer onClose={() => setCreating(false)} />}
  </Page>;
}
