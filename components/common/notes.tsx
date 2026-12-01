"use client";

import { useState, useTransition } from "react";
import { Button, Empty, Input, Tag, Timeline } from "antd";
import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import dayjs from "dayjs";
import { AppDrawer } from "@/components/common/app-drawer";
import { ConfirmAction } from "@/components/common/confirm-action";
import { Section } from "@/components/common/section";
import { UserAvatar, type StaffRef } from "@/components/common/user-avatar";
import { toast } from "@/lib/toast";

/**
 * 1 ghi chú dạng timeline, dùng chung mọi nơi: ghi chú Telesales của khách (`customers.notes`)
 * và ghi chú Sales của lịch (`clinic_appointments.sales_notes`). Server stamp at / by / by_id.
 */
export type NoteEntry = {
  id?: string; // note cũ của khách không có id → không xoá được
  title?: string | null; // không bắt buộc
  text: string;
  at: string; // ISO timestamp
  by?: string | null; // tên người ghi lúc ghi
  by_id?: string | null; // profile id → tra tên/avatar hiện tại
};

/** Người ghi: tra theo id → theo tên lưu lúc ghi (note cũ) → tên thô. */
export function noteAuthor(n: NoteEntry, staff: StaffRef[]) {
  const s = (n.by_id && staff.find((x) => x.id === n.by_id)) || (n.by ? staff.find((x) => x.user_name === n.by) : undefined);
  return { name: s?.user_name || n.by || "", avatar: s?.avatar_url };
}

/** "Thời gian · Người ghi" (chữ phụ) → [nhãn] nội dung. `clamp` = cắt 2 dòng (xem nhanh). */
export function NoteItem({ note, staff, clamp }: { note: NoteEntry; staff: StaffRef[]; clamp?: boolean }) {
  const author = noteAuthor(note, staff);
  return <div className="min-w-0">
    <div className="text-xs text-muted-foreground tabular-nums">
      {dayjs(note.at).format("DD/MM/YYYY · HH:mm")}{author.name && <> · <span className="font-medium text-foreground">{author.name}</span></>}
    </div>
    <p className={`mt-1 break-words whitespace-pre-wrap ${clamp ? "line-clamp-2" : ""}`}>
      {note.title && <Tag bordered={false} className="me-1.5">{note.title}</Tag>}{note.text}
    </p>
  </div>;
}

/** Timeline mới nhất ở trên, chấm = avatar người ghi. `onDelete` + `canDelete` → nút xoá (có hỏi lại). */
export function NoteTimeline({ notes, staff, canDelete, onDelete }: {
  notes: NoteEntry[];
  staff: StaffRef[];
  canDelete?: (n: NoteEntry) => boolean;
  onDelete?: (n: NoteEntry) => Promise<unknown>;
}) {
  const t = useTranslations("notes");
  if (!notes.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("empty")} />;
  return <Timeline items={[...notes].reverse().map((n, i) => ({
    key: n.id ?? i,
    icon: <UserAvatar src={noteAuthor(n, staff).avatar} size={22} />,
    content: <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1"><NoteItem note={n} staff={staff} /></div>
      {onDelete && canDelete?.(n) && <ConfirmAction title={t("deleteConfirm")} onConfirm={() => onDelete(n)}>
        <Button type="text" size="small" aria-label={t("delete")} title={t("delete")} className="text-muted-foreground"
          icon={<Trash2 className="size-4" />} />
      </ConfirmAction>}
    </div>,
  }))} />;
}

/** Ô soạn ghi chú gọn: chọn nhanh 1 nhãn (không bắt buộc, bấm lại để bỏ) → nội dung → Lưu; Ctrl/⌘ + Enter lưu. */
export function NoteComposer({ onAdd, suggestions, autoFocus = true }: {
  onAdd: (input: { title: string; text: string }) => Promise<{ error?: string }>;
  /** Tiêu đề gợi ý, ngăn cách "|" — mặc định `notes.suggestions`. */
  suggestions?: string;
  /** false khi nằm sẵn trong form khác (không giành focus lúc mở). */
  autoFocus?: boolean;
}) {
  const t = useTranslations("notes");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [pending, start] = useTransition();

  const save = () => start(async () => {
    if (!text.trim()) return;
    const res = await onAdd({ title, text });
    if (res.error) return void toast.error(res.error);
    toast.success(t("added"));
    setTitle("");
    setText("");
  });

  // Không nhãn field: hàng chip nhãn → ô nội dung → hàng nút. Nhãn lưu vào `title` (note cũ có tiêu đề tự gõ vẫn hiện).
  return <div className="flex flex-col gap-2">
    <div role="group" aria-label={t("titleLabel")} className="flex flex-wrap gap-1.5">
      {(suggestions ?? t("suggestions")).split("|").map((s) => <Tag.CheckableTag key={s} checked={title === s}
        className="me-0 border border-border" onChange={(on) => setTitle(on ? s : "")}>{s}</Tag.CheckableTag>)}
    </div>
    <Input.TextArea value={text} autoFocus={autoFocus} maxLength={10000} autoSize={{ minRows: 3, maxRows: 10 }}
      placeholder={t("textPlaceholder")} aria-label={t("textLabel")} aria-required onChange={(e) => setText(e.target.value)}
      onPressEnter={(e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); save(); } }} />
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-muted-foreground max-sm:hidden">{t("shortcut")}</span>
      <Button type="primary" className="ms-auto" loading={pending} disabled={!text.trim()} onClick={save}>{t("add")}</Button>
    </div>
  </div>;
}

type NotesPanelProps = {
  notes: NoteEntry[];
  staff: StaffRef[];
  /** Không truyền = chỉ xem. */
  onAdd?: (input: { title: string; text: string }) => Promise<{ error?: string }>;
  canDelete?: (n: NoteEntry) => boolean;
  onDelete?: (n: NoteEntry) => Promise<{ error?: string }>;
  autoFocus?: boolean;
};

/** Khối ghi chú: ô soạn (khi có `onAdd`) ở trên, timeline bên dưới — đặt thẳng trong drawer/form hoặc bọc NotesDrawer. */
export function NotesPanel({ notes, staff, onAdd, canDelete, onDelete, autoFocus }: NotesPanelProps) {
  const t = useTranslations("notes");
  const remove = onDelete && (async (n: NoteEntry) => {
    const res = await onDelete(n);
    if (res.error) toast.error(res.error);
    else toast.success(t("deleted"));
  });
  return <>
    {onAdd && <NoteComposer onAdd={onAdd} autoFocus={autoFocus} />}
    <Section title={<>{t("history")} <span className="font-normal text-muted-foreground">({notes.length})</span></>} className={onAdd ? "mt-5" : undefined}>
      <NoteTimeline notes={notes} staff={staff} canDelete={canDelete} onDelete={remove} />
    </Section>
  </>;
}

/** Drawer ghi chú dùng chung (bấm ô Ghi chú trên bảng). */
export function NotesDrawer({ open, title, onClose, ...panel }: Omit<NotesPanelProps, "autoFocus"> & {
  open: boolean;
  title: React.ReactNode;
  onClose: () => void;
}) {
  return <AppDrawer open={open} onClose={onClose} size={520} destroyOnHidden title={title}>
    <NotesPanel {...panel} />
  </AppDrawer>;
}

/** Ô bảng: ghi chú gần nhất (thời gian · +N, tiêu đề, nội dung 2 dòng); `contentOnly` = chỉ nội dung. Bấm mở drawer. */
export function NoteCell({ notes, contentOnly, emptyText, label, onOpen }: {
  notes: NoteEntry[];
  contentOnly?: boolean;
  emptyText: string;
  label: string;
  onOpen: () => void;
}) {
  const last = notes.at(-1);
  return <button type="button" aria-label={label}
    className="block w-full cursor-pointer rounded text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
    title={contentOnly ? notes.map((n) => n.text).join("\n\n") : undefined} onClick={onOpen}>
    {last ? <div className="leading-tight">
      {!contentOnly && <div className="text-xs text-muted-foreground tabular-nums">
        {dayjs(last.at).format("DD/MM/YYYY HH:mm")}{notes.length > 1 && ` · +${notes.length - 1}`}
      </div>}
      {!contentOnly && last.title && <div className="mt-0.5 truncate font-medium">{last.title}</div>}
      <div className={`line-clamp-2 whitespace-pre-wrap ${contentOnly ? "" : "mt-0.5"}`}>{last.text}</div>
    </div> : <span className="text-muted-foreground">{emptyText}</span>}
  </button>;
}
