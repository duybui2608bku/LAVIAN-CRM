"use client";

import { useState, useTransition } from "react";
import { Button, Input, Modal, Select, type TableProps } from "antd";
import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { reviewLeave } from "@/app/(app)/leave/actions";
import { DateTimeCell } from "@/components/common/cells";
import { DataTable } from "@/components/common/data-table";
import { DateRangeFilter } from "@/components/common/date-range-filter";
import { useCurrentUserId } from "@/components/common/permissions";
import { FilterTabs } from "@/components/common/filter-tabs";
import { staffLabel, type StaffRef } from "@/components/common/user-avatar";
import { LeaveCard, LeaveFlags, LeaveKindLabel, LeaveRangeText, LeaveStatusTag } from "@/components/leave/leave-shared";
import { Page, PageToolbar } from "@/components/layout/page";
import { useRangeNav } from "@/hooks/use-range-nav";
import type { DateRange } from "@/lib/date-presets";
import { toast } from "@/lib/toast";
import { LEAVE_STATUSES, type LeaveRequest, type LeaveStatus } from "@/types/leave";
import { DEPARTMENTS } from "@/types/user";

type Decision = "approved" | "rejected" | "cancelled";

/**
 * Trang duyệt đơn nghỉ (admin / Leader Telesales): tab trạng thái (mặc định Chờ duyệt), lọc ngày / bộ phận / nhân viên,
 * Duyệt / Từ chối / Huỷ phép. `selfReview` = false (Leader): đơn của chính mình không có nút duyệt.
 */
export function LeaveApprovalsView({ rows, staff, range, selfReview }: {
  rows: LeaveRequest[]; staff: StaffRef[]; range: DateRange; selfReview: boolean;
}) {
  const t = useTranslations();
  const tl = useTranslations("leave");
  const { range: shownRange, pending: loading, goRange } = useRangeNav("/leave/approvals", range);
  const me = useCurrentUserId();
  const [status, setStatus] = useState<LeaveStatus | "all">("pending");
  const [dept, setDept] = useState<string | undefined>();
  const [user, setUser] = useState<string | undefined>();
  const [reviewing, setReviewing] = useState<{ row: LeaveRequest; decision: Decision } | null>(null);
  const person = (id: string) => staff.find((s) => s.id === id);

  const filtered = rows.filter((r) => (!dept || person(r.user_id)?.department === dept) && (!user || r.user_id === user));
  const shown = status === "all" ? filtered : filtered.filter((r) => r.status === status);
  const count = (s: LeaveStatus) => filtered.filter((r) => r.status === s).length;

  // null = không có nút nào (Leader xem đơn của chính mình, đơn đã từ chối / huỷ).
  const actionsOf = (r: LeaveRequest, size: "small" | "middle") => {
    if (!selfReview && r.user_id === me) return null;
    if (r.status === "pending") return <>
      <Button size={size} icon={<X className="size-3.5" />} onClick={() => setReviewing({ row: r, decision: "rejected" })}>
        {tl("reject")}
      </Button>
      <Button size={size} type="primary" icon={<Check className="size-3.5" />}
        onClick={() => setReviewing({ row: r, decision: "approved" })}>{tl("approve")}</Button>
    </>;
    if (r.status === "approved") return <Button size={size} danger onClick={() => setReviewing({ row: r, decision: "cancelled" })}>
      {tl("revoke")}
    </Button>;
    return null;
  };

  const columns: TableProps<LeaveRequest>["columns"] = [
    { title: tl("employee"), width: 200, render: (_, r) => {
      const p = person(r.user_id);
      return <div className="flex min-w-0 flex-col gap-0.5">
        {staffLabel(p)}
        {p?.department && <span className="ps-6.5 text-xs text-muted-foreground">{t(`users.dept_${p.department}`)}</span>}
      </div>;
    } },
    { title: tl("kind"), width: 130, render: (_, r) => <LeaveKindLabel kind={r.kind} /> },
    { title: tl("dates"), render: (_, r) => <LeaveRangeText r={r} /> },
    { title: tl("reason"), render: (_, r) => <div className="max-w-xs whitespace-pre-wrap break-words">{r.reason}</div> },
    { title: tl("sentAt"), width: 110, render: (_, r) => <DateTimeCell value={r.created_at} /> },
    { title: tl("status"), width: 200, render: (_, r) => <div className="flex flex-col items-start gap-1">
      <LeaveStatusTag status={r.status} />
      <LeaveFlags r={r} />
      {r.review_note && <span className="max-w-48 text-xs text-muted-foreground">{r.review_note}</span>}
    </div> },
    { key: "actions", width: 190, align: "right", render: (_, r) => <div className="flex justify-end gap-2">{actionsOf(r, "small")}</div> },
  ];

  return <Page>
    <FilterTabs<LeaveStatus | "all"> value={status} onChange={setStatus} items={[
      ...LEAVE_STATUSES.map((s) => ({ value: s, label: tl(`status_${s}`), count: count(s) })),
      { value: "all", label: tl("all"), count: filtered.length },
    ]} />
    <PageToolbar>
      <DateRangeFilter value={shownRange} onChange={goRange} />
      <Select allowClear placeholder={tl("allDepartments")} value={dept} onChange={setDept}
        options={DEPARTMENTS.map((d) => ({ value: d, label: t(`users.dept_${d}`) }))} />
      <Select allowClear showSearch={{ optionFilterProp: "title" }} placeholder={tl("allStaff")} value={user} onChange={setUser}
        options={staff.filter((s) => rows.some((r) => r.user_id === s.id))
          .map((s) => ({ value: s.id, label: staffLabel(s), title: s.user_name }))} />
    </PageToolbar>
    <DataTable<LeaveRequest> columns={columns} dataSource={shown} loading={loading} empty={status === "pending" ? tl("emptyPending") : tl("empty")}
      mobileCard={(r) => {
        const p = person(r.user_id);
        return <LeaveCard r={r} person={staffLabel(p)} department={p?.department ? t(`users.dept_${p.department}`) : undefined}
          actions={actionsOf(r, "middle")} />;
      }} />
    {reviewing && <ReviewModal {...reviewing} staff={staff} onClose={() => setReviewing(null)} />}
  </Page>;
}

/** Xác nhận Duyệt / Từ chối / Huỷ phép kèm ghi chú gửi người xin. */
function ReviewModal({ row, decision, staff, onClose }: {
  row: LeaveRequest;
  decision: Decision;
  staff: StaffRef[];
  onClose: () => void;
}) {
  const tl = useTranslations("leave");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();

  const submit = () => start(async () => {
    const res = await reviewLeave(row.id, decision, note);
    if (res.error) return void toast.error(res.error);
    toast.success(tl(`done_${decision}`));
    onClose();
  });

  return <Modal open title={tl(`confirm_${decision}`)} onCancel={onClose} onOk={submit} confirmLoading={pending}
    okText={tl(`action_${decision}`)} okButtonProps={{ danger: decision !== "approved" }} width={460} destroyOnHidden>
    <div className="flex flex-col gap-3">
      <div className="surface flex flex-col gap-1.5 p-3">
        {staffLabel(staff.find((s) => s.id === row.user_id), 24)}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <LeaveKindLabel kind={row.kind} />
          <LeaveRangeText r={row} />
        </div>
        <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{row.reason}</p>
        <LeaveFlags r={row} />
      </div>
      <Input.TextArea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} autoSize={{ minRows: 2, maxRows: 5 }}
        placeholder={tl("notePlaceholder")} aria-label={tl("note")} />
    </div>
  </Modal>;
}
