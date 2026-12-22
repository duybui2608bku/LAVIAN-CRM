"use client";

import { useState, useTransition } from "react";
import { DatePicker, Form, Input, Segmented, Select } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useTranslations } from "next-intl";

import { createLeave } from "@/app/(app)/leave/actions";
import { StatusTag } from "@/components/common/cells";
import { FormDrawer } from "@/components/common/form-drawer";
import { leaveDays } from "@/lib/leave";
import { toast } from "@/lib/toast";
import {
  LEAVE_KIND_COLOR, LEAVE_KINDS, LEAVE_PERIODS, LEAVE_STATUS_COLOR,
  type LeaveKind, type LeavePeriod, type LeaveRequest, type LeaveStatus,
} from "@/types/leave";

export function LeaveStatusTag({ status }: { status: LeaveStatus }) {
  const t = useTranslations("leave");
  return <StatusTag color={LEAVE_STATUS_COLOR[status]} label={t(`status_${status}`)} />;
}

/** Điều kiện tự duyệt chưa đạt — lý do đơn phải chờ quản lý. */
export function LeaveFlags({ r }: { r: Pick<LeaveRequest, "status" | "review_flags"> }) {
  const t = useTranslations("leave");
  if (r.status !== "pending" || !r.review_flags.length) return null;
  return <ul className="flex flex-col gap-0.5 text-xs text-muted-foreground">
    {r.review_flags.map((f) => <li key={f}>{t(`flag_${f}`)}</li>)}
  </ul>;
}

/** Chấm màu + tên loại nghỉ (màu luôn kèm chữ). */
export function LeaveKindLabel({ kind }: { kind: LeaveKind }) {
  const t = useTranslations("leave");
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
    <span className="size-2 shrink-0 rounded-full" style={{ background: LEAVE_KIND_COLOR[kind] }} aria-hidden />
    {t(`kind_${kind}`)}
  </span>;
}

/** "10/12 → 12/12/2026 · 3 ngày" / "10/12/2026 · Sáng". */
export function LeaveRangeText({ r, withDays = true }: {
  r: Pick<LeaveRequest, "start_date" | "end_date" | "period">;
  withDays?: boolean;
}) {
  const t = useTranslations("leave");
  const s = dayjs(r.start_date);
  const e = dayjs(r.end_date);
  const range = r.start_date === r.end_date ? s.format("DD/MM/YYYY")
    : `${s.format(s.year() === e.year() ? "DD/MM" : "DD/MM/YYYY")} → ${e.format("DD/MM/YYYY")}`;
  const tail = r.period !== "full" ? t(`period_${r.period}`) : withDays ? t("days", { n: leaveDays(r) }) : null;
  return <span className="tabular-nums">{range}{tail && <span className="text-muted-foreground"> · {tail}</span>}</span>;
}

type FormValues = { kind: LeaveKind; range: [Dayjs, Dayjs]; period: LeavePeriod; reason: string };

/** Drawer tạo đơn nghỉ: loại, khoảng ngày, buổi (chỉ khi nghỉ 1 ngày), lý do. */
export function CreateLeaveDrawer({ onClose }: { onClose: () => void }) {
  const t = useTranslations("leave");
  const [form] = Form.useForm<FormValues>();
  const [pending, start] = useTransition();
  const range = Form.useWatch("range", form);
  const period = Form.useWatch("period", form) ?? "full";
  const singleDay = !range || range[0].isSame(range[1], "day");
  const [today] = useState(() => dayjs().startOf("day"));

  const submit = (v: FormValues) => start(async () => {
    const res = await createLeave({
      kind: v.kind,
      start_date: v.range[0].format("YYYY-MM-DD"),
      end_date: v.range[1].format("YYYY-MM-DD"),
      period: singleDay ? v.period : "full",
      reason: v.reason,
    });
    if (res.error) return void toast.error(res.error);
    toast.success(t(res.status === "approved" ? "sentApproved" : "sent"));
    onClose();
  });

  const total = range ? leaveDays({
    start_date: range[0].format("YYYY-MM-DD"), end_date: range[1].format("YYYY-MM-DD"), period: singleDay ? period : "full",
  }) : 0;

  return <FormDrawer open onClose={onClose} pending={pending} submitText={t("send")} onSubmit={() => form.submit()}>
    <Form form={form} layout="vertical" requiredMark={false} onFinish={submit}
      initialValues={{ kind: "annual", period: "full" }}>
      <Form.Item name="kind" label={t("kind")}>
        <Select options={LEAVE_KINDS.map((k) => ({ value: k, label: <LeaveKindLabel kind={k} /> }))} />
      </Form.Item>
      <Form.Item name="range" label={t("dates")} rules={[{ required: true, message: t("datesRequired") }]}
        extra={<>{total > 0 && <div>{t("total", { n: total })}</div>}<div>{t("autoRules")}</div></>}>
        <DatePicker.RangePicker className="w-full" format="DD/MM/YYYY" inputReadOnly
          // Cho chọn ngày đã qua tối đa 30 ngày (xin bù khi nghỉ đột xuất).
          disabledDate={(d) => d.isBefore(today.subtract(30, "day"))} />
      </Form.Item>
      {singleDay && <Form.Item name="period" label={t("period")}>
        <Segmented<LeavePeriod> block options={LEAVE_PERIODS.map((p) => ({ value: p, label: t(`period_${p}`) }))} />
      </Form.Item>}
      <Form.Item name="reason" label={t("reason")} rules={[{ required: true, whitespace: true, message: t("reasonRequired") }]}>
        <Input.TextArea placeholder={t("reasonPlaceholder")} autoSize={{ minRows: 3, maxRows: 8 }} maxLength={1000} showCount />
      </Form.Item>
    </Form>
  </FormDrawer>;
}
