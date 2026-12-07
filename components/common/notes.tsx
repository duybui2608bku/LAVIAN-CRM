"use client";

import { useState, useTransition } from "react";
import { Button, Empty, Input, Tag, Timeline } from "antd";
import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import dayjs from "dayjs";
import { AppDrawer, DRAWER_NARROW } from "@/components/common/app-drawer";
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

/** Dòng phụ dưới nội dung note, chữ rất nhỏ: [avatar] Người ghi · ngày giờ (· +N note cũ hơn). */
function NoteMeta({ note, staff, avatar, more }: { note: NoteEntry; staff: StaffRef[]; avatar?: boolean; more?: number }) {
  const author = noteAuthor(note, staff);
  return <div className="mt-1 flex min-w-0 items-center gap-1 text-[10px] leading-none text-muted-foreground tabular-nums">
    {avatar && <UserAvatar src={author.avatar} size={14} />}
    <span className="truncate">
      {author.name && <><span className="font-medium">{author.name}</span> · </>}
      {dayjs(note.at).format("DD/MM/YYYY HH:mm")}{more ? ` · +${more}` : ""}
    </span>
  </div>;
}

/**
 * [nhãn] nội dung ở trên → dòng phụ người ghi · ngày giờ ở dưới. `clamp` = cắt 2 dòng (xem nhanh).
 * `avatar`: hiện avatar người ghi ở dòng phụ — bỏ khi đã nằm trong timeline (chấm timeline là avatar).
 */
export function NoteItem({ note, staff, clamp, avatar }: { note: NoteEntry; staff: StaffRef[]; clamp?: boolean; avatar?: boolean }) {
  return <div className="min-w-0">
    <p className={`break-words whitespace-pre-wrap ${clamp ? "line-clamp-2" : ""}`}>
      {note.title && <Tag bordered={false} className="me-1.5">{note.title}</Tag>}{note.text}
    </p>
    <NoteMeta note={note} staff={staff} avatar={avatar} />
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

/** Hàng chip chọn nhanh 1 nhãn ghi chú (bấm lại để bỏ). value/onChange chuẩn antd → dùng được trong Form.Item. */
export function NoteTitleChips({ value = "", onChange, suggestions }: {
  value?: string;
  onChange?: (v: string) => void;
  /** Tiêu đề gợi ý, ngăn cách "|" — mặc định `notes.suggestions`. */
  suggestions?: string;
}) {
  const t = useTranslations("notes");
  return <div role="group" aria-label={t("titleLabel")} className="flex flex-wrap gap-1.5">
    {(suggestions ?? t("suggestions")).split("|").map((s) => <Tag.CheckableTag key={s} checked={value === s}
      className="me-0 border border-border" onChange={(on) => onChange?.(on ? s : "")}>{s}</Tag.CheckableTag>)}
  </div>;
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
    <NoteTitleChips value={title} onChange={setTitle} suggestions={suggestions} />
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
export function NotesDrawer({ open, onClose, ...panel }: Omit<NotesPanelProps, "autoFocus"> & {
  open: boolean;
  onClose: () => void;
}) {
  return <AppDrawer open={open} onClose={onClose} size={DRAWER_NARROW} destroyOnHidden>
    <NotesPanel {...panel} />
  </AppDrawer>;
}

/** Ô bảng: ghi chú gần nhất (tiêu đề, nội dung 2 dòng) → dòng phụ avatar · người ghi · ngày giờ · +N. Bấm mở drawer. */
export function NoteCell({ notes, staff, emptyText, label, onOpen }: {
  notes: NoteEntry[];
  staff: StaffRef[];
  emptyText: string;
  label: string;
  onOpen: () => void;
}) {
  const last = notes.at(-1);
  return <button type="button" aria-label={label}
    className="block w-full cursor-pointer rounded text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
    onClick={onOpen}>
    {last ? <div className="leading-tight">
      {last.title && <div className="truncate font-medium">{last.title}</div>}
      <div className={`line-clamp-2 whitespace-pre-wrap ${last.title ? "mt-0.5" : ""}`}>{last.text}</div>
      <NoteMeta note={last} staff={staff} avatar more={notes.length - 1} />
    </div> : <span className="text-muted-foreground">{emptyText}</span>}
  </button>;
}
