"use client";

import { useState } from "react";
import { Select, type TableProps } from "antd";
import dayjs from "dayjs";
import { useTranslations } from "next-intl";

import { AppDrawer } from "@/components/common/app-drawer";
import { DateTimeCell, StatusTag } from "@/components/common/cells";
import { DataTable } from "@/components/common/data-table";
import { DateRangeFilter } from "@/components/common/date-range-filter";
import { FilterTabs } from "@/components/common/filter-tabs";
import { staffLabel, staffName, type StaffRef } from "@/components/common/user-avatar";
import { AnswerText } from "@/components/layout/assistant";
import { Page, PageToolbar } from "@/components/layout/page";
import { useRangeNav } from "@/hooks/use-range-nav";
import type { ReplyStatus } from "@/lib/assistant";
import type { DateRange } from "@/lib/date-presets";

export type AssistantLog = { id: string; user_id: string; question: string; status: ReplyStatus; answer: string; created_at: string };

// Việc cần làm (thiếu kiến thức) đứng đầu.
const COLOR: Record<ReplyStatus, string> = { unknown: "orange", restricted: "purple", off_topic: "default", answer: "green", greeting: "default" };
const STATUSES = Object.keys(COLOR) as ReplyStatus[];

/** Trang Câu hỏi trợ lý (openspec `crm-assistant`), chỉ quản trị viên: nhân viên hỏi gì, câu nào trợ lý chưa có thông tin. */
export function AssistantLogView({ rows, staff, range }: { rows: AssistantLog[]; staff: StaffRef[]; range: DateRange }) {
  const t = useTranslations("assistantLog");
  const { range: shownRange, pending: loading, goRange } = useRangeNav("/feedback/assistant", range);
  const [status, setStatus] = useState<ReplyStatus | "all">("all");
  const [user, setUser] = useState<string | undefined>();
  const [open, setOpen] = useState<AssistantLog | null>(null);

  const filtered = user ? rows.filter((r) => r.user_id === user) : rows;
  const shown = status === "all" ? filtered : filtered.filter((r) => r.status === status);
  const askers = new Set(rows.map((r) => r.user_id));
  const tag = (s: ReplyStatus) => <StatusTag color={COLOR[s]} label={t(`status_${s}`)} />;

  const columns: TableProps<AssistantLog>["columns"] = [
    { title: t("colQuestion"), render: (_, r) => <div className="max-w-xl min-w-0 leading-tight">
      <div className="truncate font-medium">{r.question}</div>
      {r.answer && <div className="mt-1 truncate text-xs text-muted-foreground">{r.answer}</div>}
    </div> },
    { title: t("colUser"), width: 180, render: (_, r) => staffName(staff, r.user_id) },
    { title: t("colTime"), width: 110, render: (_, r) => <DateTimeCell value={r.created_at} /> },
    { title: t("colStatus"), width: 150, render: (_, r) => tag(r.status) },
  ];

  return <Page>
    <FilterTabs<ReplyStatus | "all"> value={status} onChange={setStatus} items={[
      { value: "all", label: t("all"), count: filtered.length },
      ...STATUSES.map((s) => ({ value: s, label: t(`status_${s}`), count: filtered.filter((r) => r.status === s).length })),
    ]} />
    <PageToolbar>
      <DateRangeFilter value={shownRange} onChange={goRange} />
      <Select allowClear showSearch={{ optionFilterProp: "title" }} className="w-48" placeholder={t("allUsers")} value={user} onChange={setUser}
        options={staff.filter((s) => askers.has(s.id)).map((s) => ({ value: s.id, label: staffLabel(s), title: s.user_name }))} />
    </PageToolbar>
    <DataTable<AssistantLog> columns={columns} dataSource={shown} loading={loading} empty={t("empty")}
      mobileCard={(r) => <div className="flex min-w-0 flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <span className="line-clamp-2 min-w-0 wrap-break-word font-medium">{r.question}</span>
          {tag(r.status)}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {staffName(staff, r.user_id)}
          <span className="tabular-nums">{dayjs(r.created_at).format("DD/MM/YYYY HH:mm")}</span>
        </div>
      </div>}
      onRow={(r) => ({ onClick: () => setOpen(r), className: "cursor-pointer" })} />
    <AppDrawer open={!!open} onClose={() => setOpen(null)} size={420} title={t("detail")}>
      {open && <div className="flex flex-col gap-4 text-sm leading-relaxed">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {tag(open.status)}
          {staffName(staff, open.user_id)}
          <span>{dayjs(open.created_at).format("DD/MM/YYYY HH:mm")}</span>
        </div>
        <p className="m-0 font-medium wrap-break-word whitespace-pre-line">{open.question}</p>
        <AnswerText status={open.status} answer={open.answer} />
      </div>}
    </AppDrawer>
  </Page>;
}
