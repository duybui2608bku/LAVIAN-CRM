"use client";

import { useState, useTransition } from "react";
import { Button, Form, Image, Input, Segmented, Select, type TableProps } from "antd";
import { ImageIcon, MessageSquare, Plus, Send, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import dayjs from "dayjs";

import { createFeedback, deleteFeedback, replyFeedback } from "@/app/(app)/feedback/actions";
import { AppDrawer } from "@/components/common/app-drawer";
import { DateTimeCell, StatusTag } from "@/components/common/cells";
import { ConfirmAction } from "@/components/common/confirm-action";
import { DataTable } from "@/components/common/data-table";
import { DateRangeFilter } from "@/components/common/date-range-filter";
import { FormDrawer } from "@/components/common/form-drawer";
import { ImageUpload } from "@/components/common/image-upload";
import { Section } from "@/components/common/section";
import { FilterTabs } from "@/components/common/filter-tabs";
import { staffLabel, staffName, type StaffRef } from "@/components/common/user-avatar";
import { Page, PageToolbar } from "@/components/layout/page";
import { useRangeNav } from "@/hooks/use-range-nav";
import type { DateRange } from "@/lib/date-presets";
import { toast } from "@/lib/toast";
import {
  FEEDBACK_KINDS, FEEDBACK_MAX_IMAGES, FEEDBACK_STATUS_COLOR, FEEDBACK_STATUSES,
  type Feedback, type FeedbackInput, type FeedbackKind, type FeedbackStatus,
} from "@/types/feedback";
import { DEPARTMENTS } from "@/types/user";

type Me = { id: string; isAdmin: boolean };

/** Thẻ trạng thái (màu + chữ — không chỉ dựa vào màu). */
function StatusBadge({ status }: { status: FeedbackStatus }) {
  const t = useTranslations("feedback");
  return <StatusTag color={FEEDBACK_STATUS_COLOR[status]} label={t(`status_${status}`)} />;
}

/**
 * Trang Góp ý & Đề xuất (openspec `staff-feedback`). Nhân viên: gửi + xem góp ý của mình. Admin: xem tất cả, lọc theo
 * bộ phận, đổi trạng thái + bình luận trong drawer. Khoảng ngày gửi qua URL (?from=&to=), ?id= mở sẵn drawer.
 */
export function FeedbackView({ rows, staff, range, openId, me }: {
  rows: Feedback[];
  staff: StaffRef[];
  range: DateRange;
  openId: string | null;
  me: Me;
}) {
  const t = useTranslations();
  const tf = useTranslations("feedback");
  const { range: shownRange, pending: loading, goRange } = useRangeNav("/feedback", range);
  const [status, setStatus] = useState<FeedbackStatus | "all">("all");
  const [kind, setKind] = useState<FeedbackKind | undefined>();
  const [dept, setDept] = useState<string | undefined>();
  const [creating, setCreating] = useState(false);
  // Drawer: mở theo ?id= (link thông báo) — đổi link khi đang ở trang thì mở lại theo id mới.
  const [openIdState, setOpenIdState] = useState(openId);
  const [prevOpenId, setPrevOpenId] = useState(openId);
  if (openId !== prevOpenId) {
    setPrevOpenId(openId);
    setOpenIdState(openId);
  }
  const open = rows.find((r) => r.id === openIdState) ?? null;

  const filtered = rows.filter((r) => (!kind || r.kind === kind) && (!dept || r.department === dept));
  const shown = status === "all" ? filtered : filtered.filter((r) => r.status === status);
  const count = (s: FeedbackStatus) => filtered.filter((r) => r.status === s).length;

  const columns: TableProps<Feedback>["columns"] = [
    { title: tf("colTitle"), render: (_, r) => <div className="min-w-0 max-w-md leading-tight">
      <div className="flex items-center gap-1.5">
        <StatusTag color={r.kind === "suggestion" ? "purple" : "cyan"} label={tf(`kind_${r.kind}`)} />
        <span className="truncate font-medium">{r.title}</span>
      </div>
      <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="truncate">{r.body}</span>
        {r.images.length > 0 && <span className="flex shrink-0 items-center gap-1"><ImageIcon className="size-3.5" aria-hidden />{r.images.length}</span>}
        {r.comments.length > 0 && <span className="flex shrink-0 items-center gap-1"><MessageSquare className="size-3.5" aria-hidden />{r.comments.length}</span>}
      </div>
    </div> },
    ...(me.isAdmin ? [
      { title: tf("colSender"), width: 180, render: (_: unknown, r: Feedback) => staffName(staff, r.created_by) },
      { title: tf("colDepartment"), width: 160, render: (_: unknown, r: Feedback) =>
        r.department ? t(`users.dept_${r.department}`) : "—" },
    ] : []),
    { title: tf("colCreated"), width: 110, render: (_, r) => <DateTimeCell value={r.created_at} /> },
    { title: tf("colStatus"), width: 130, render: (_, r) => <StatusBadge status={r.status} /> },
  ];

  return <Page>
    <FilterTabs<FeedbackStatus | "all"> value={status} onChange={setStatus} items={[
      { value: "all", label: tf("all"), count: filtered.length },
      ...FEEDBACK_STATUSES.map((s) => ({ value: s, label: tf(`status_${s}`), count: count(s) })),
    ]} />
    <PageToolbar>
      <Button type="primary" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>{tf("create")}</Button>
      <DateRangeFilter value={shownRange} onChange={goRange} />
      <Select allowClear placeholder={tf("allKinds")} value={kind} onChange={setKind}
        options={FEEDBACK_KINDS.map((k) => ({ value: k, label: tf(`kind_${k}`) }))} />
      {me.isAdmin && <Select allowClear placeholder={tf("allDepartments")} value={dept} onChange={setDept}
        options={DEPARTMENTS.map((d) => ({ value: d, label: t(`users.dept_${d}`) }))} />}
    </PageToolbar>
    <DataTable<Feedback> columns={columns} dataSource={shown} loading={loading} empty={tf("empty")}
      mobileCard={(r) => <div className="flex min-w-0 flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <span className="line-clamp-2 min-w-0 break-words font-medium">{r.title}</span>
          <StatusBadge status={r.status} />
        </div>
        <p className="line-clamp-2 break-words text-sm text-muted-foreground">{r.body}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>{tf(`kind_${r.kind}`)}</span>
          {me.isAdmin && <span>{staffName(staff, r.created_by)}</span>}
          {me.isAdmin && r.department && <span>{t(`users.dept_${r.department}`)}</span>}
          <span className="tabular-nums">{dayjs(r.created_at).format("DD/MM/YYYY HH:mm")}</span>
          {r.images.length > 0 && <span className="flex items-center gap-1"><ImageIcon className="size-3.5" aria-hidden />{r.images.length}</span>}
          {r.comments.length > 0 && <span className="flex items-center gap-1"><MessageSquare className="size-3.5" aria-hidden />{r.comments.length}</span>}
        </div>
      </div>}
      onRow={(r) => ({ onClick: () => setOpenIdState(r.id), className: "cursor-pointer" })} />
    {creating && <CreateDrawer onClose={() => setCreating(false)} />}
    {open && <FeedbackDrawer key={open.id} row={open} staff={staff} me={me} onClose={() => setOpenIdState(null)} />}
  </Page>;
}

/** Drawer gửi góp ý: loại, tiêu đề, nội dung, tối đa 6 ảnh (chọn file hoặc bấm ô rồi Ctrl+V). */
function CreateDrawer({ onClose }: { onClose: () => void }) {
  const tf = useTranslations("feedback");
  const [form] = Form.useForm<FeedbackInput>();
  const [images, setImages] = useState<string[]>([]);
  const [pending, start] = useTransition();

  const submit = (v: FeedbackInput) => start(async () => {
    const res = await createFeedback({ ...v, images });
    if (res.error) return void toast.error(res.error);
    toast.success(tf("sent"));
    onClose();
  });

  return <FormDrawer open onClose={onClose} pending={pending} submitText={tf("send")} onSubmit={() => form.submit()}>
    <Form form={form} layout="vertical" requiredMark={false} onFinish={submit} initialValues={{ kind: "feedback" }}>
      <Form.Item name="kind" label={tf("kind")}>
        <Segmented<FeedbackKind> block options={FEEDBACK_KINDS.map((k) => ({ value: k, label: tf(`kind_${k}`) }))} />
      </Form.Item>
      <Form.Item name="title" label={tf("titleLabel")} rules={[{ required: true, whitespace: true, message: tf("titleRequired") }, { max: 200 }]}>
        <Input placeholder={tf("titlePlaceholder")} maxLength={200} />
      </Form.Item>
      <Form.Item name="body" label={tf("body")} rules={[{ required: true, whitespace: true, message: tf("bodyRequired") }, { max: 5000 }]}>
        <Input.TextArea placeholder={tf("bodyPlaceholder")} autoSize={{ minRows: 4, maxRows: 10 }} maxLength={5000} showCount />
      </Form.Item>
      <Form.Item label={tf("images", { max: FEEDBACK_MAX_IMAGES })} extra={tf("imagesHint")}>
        <div className="flex flex-wrap gap-2">
          {images.map((url, i) => <ImageUpload key={url} value={url} className="w-20"
            onChange={(next) => setImages((list) => next ? list.map((u, k) => (k === i ? next : u)) : list.filter((_, k) => k !== i))} />)}
          {images.length < FEEDBACK_MAX_IMAGES && <ImageUpload paste className="w-20" label={tf("addImage")}
            onChange={(url) => url && setImages((list) => [...list, url])} />}
        </div>
      </Form.Item>
    </Form>
  </FormDrawer>;
}

/** Drawer chi tiết: nội dung, ảnh, dòng thời gian trao đổi; ô trả lời ở đáy (admin chọn được trạng thái mới). */
function FeedbackDrawer({ row, staff, me, onClose }: { row: Feedback; staff: StaffRef[]; me: Me; onClose: () => void }) {
  const t = useTranslations();
  const tf = useTranslations("feedback");
  const [body, setBody] = useState("");
  const [status, setStatus] = useState<FeedbackStatus>(row.status);
  const [pending, start] = useTransition();
  const person = (id: string) => staff.find((s) => s.id === id);
  const changed = me.isAdmin && status !== row.status;
  const canDelete = me.isAdmin || (row.created_by === me.id && row.status === "new");

  const send = () => start(async () => {
    const res = await replyFeedback(row.id, { body, status: changed ? status : null });
    if (res.error) return void toast.error(res.error);
    toast.success(changed ? tf("statusSaved") : tf("commentSent"));
    setBody("");
  });

  const remove = () => start(async () => {
    const res = await deleteFeedback(row.id);
    if (res.error) return void toast.error(res.error);
    toast.success(tf("deleted"));
    onClose();
  });

  return <AppDrawer open onClose={onClose} size={560} title={row.title}
    extra={canDelete && <ConfirmAction title={tf("deleteConfirm")} onConfirm={remove}>
      <Button type="text" danger aria-label={tf("delete")} title={tf("delete")} icon={<Trash2 className="size-4" />} />
    </ConfirmAction>}
    footer={<div className="flex flex-col gap-2">
      <Input.TextArea value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000}
        placeholder={me.isAdmin ? tf("replyPlaceholderAdmin") : tf("replyPlaceholder")} aria-label={tf("reply")}
        autoSize={{ minRows: 2, maxRows: 6 }} />
      <div className="flex items-center justify-end gap-2">
        {me.isAdmin && <Select<FeedbackStatus> value={status} onChange={setStatus} className="w-44" aria-label={tf("colStatus")}
          options={FEEDBACK_STATUSES.map((s) => ({ value: s, label: tf(`status_${s}`) }))} />}
        <Button type="primary" icon={<Send className="size-4" />} loading={pending} disabled={!body.trim() && !changed}
          onClick={send}>{changed ? tf("saveStatus") : tf("send")}</Button>
      </div>
    </div>}>
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <StatusTag color={row.kind === "suggestion" ? "purple" : "cyan"} label={tf(`kind_${row.kind}`)} />
        <StatusBadge status={row.status} />
        <span className="text-foreground">{staffLabel(person(row.created_by))}</span>
        {row.department && <span>· {t(`users.dept_${row.department}`)}</span>}
        <span>· {dayjs(row.created_at).format("DD/MM/YYYY HH:mm")}</span>
      </div>
      <p className="whitespace-pre-wrap break-words">{row.body}</p>
      {row.images.length > 0 && <Image.PreviewGroup>
        <div className="flex flex-wrap gap-2">
          {row.images.map((url, i) => <Image key={url} src={url} width={96} height={96} alt={tf("imageAlt", { n: i + 1 })}
            className="rounded border border-border object-cover" />)}
        </div>
      </Image.PreviewGroup>}
      <Section title={tf("history", { count: row.comments.length })}>
        {row.comments.length ? <ol className="flex flex-col gap-4">
          {row.comments.map((c) => <li key={c.id} className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="text-foreground">{staffLabel(person(c.user_id))}</span>
              <span>{dayjs(c.created_at).format("DD/MM/YYYY HH:mm")}</span>
            </div>
            {c.status && <div className="flex items-center gap-1.5 ps-6.5 text-xs">
              {tf("changedTo")} <StatusBadge status={c.status} />
            </div>}
            {c.body && <p className="whitespace-pre-wrap break-words ps-6.5">{c.body}</p>}
          </li>)}
        </ol> : <p className="text-muted-foreground">{tf("noHistory")}</p>}
      </Section>
    </div>
  </AppDrawer>;
}
