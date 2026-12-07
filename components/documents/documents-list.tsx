"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button, Empty, Input } from "antd";
import dayjs from "dayjs";
import { Clapperboard, FileText, Heart, MessageSquare, Pencil, Plus, Search, Trash2 } from "lucide-react";

import { StatusTag } from "@/components/common/cells";
import { ClearableSelect } from "@/components/common/clearable-select";
import { useConfirm } from "@/components/common/confirm-action";
import { DateRangePicker } from "@/components/common/date-picker";
import { ClearFilters } from "@/components/common/filter-controls";
import { RowActions } from "@/components/common/row-actions";
import { UserAvatar } from "@/components/common/user-avatar";
import { Page, PageHeader, PageToolbar } from "@/components/layout/page";
import { deleteDocument } from "@/app/(app)/documents/actions";
import { DOCUMENT_CATEGORIES } from "@/lib/document-categories";
import { toast } from "@/lib/toast";
import type { DocumentListItem } from "@/types/document";

/** Bỏ dấu để tìm "quy trinh" ra "Quy trình". */
const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/đ/g, "d").toLowerCase();

export function DocumentsList({ documents, isAdmin }: { documents: DocumentListItem[]; isAdmin: boolean }) {
  const t = useTranslations("documents");
  const tn = useTranslations("nav");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [dates, setDates] = useState({ from: "", to: "" });

  const needle = fold(q.trim());
  const shown = documents.filter((d) => {
    const day = dayjs(d.created_at).format("YYYY-MM-DD"); // ngày theo giờ máy, khớp ngày hiển thị
    return (
      (!category || d.category === category) &&
      (!needle || fold(d.title).includes(needle)) &&
      (!dates.from || day >= dates.from) &&
      (!dates.to || day <= dates.to)
    );
  });
  // Nhóm theo thứ tự danh mục cố định; bỏ nhóm trống.
  const groups = DOCUMENT_CATEGORIES.map((c) => ({ ...c, docs: shown.filter((d) => d.category === c.value) })).filter(
    (g) => g.docs.length,
  );
  const filtered = Boolean(q || category || dates.from || dates.to);

  return (
    <Page>
      <PageHeader
        title={tn("documents")}
        actions={
          isAdmin ? (
            <Link href="/documents/new">
              <Button type="primary" icon={<Plus className="size-4" />} className="w-full">
                {t("new")}
              </Button>
            </Link>
          ) : null
        }
      />
      <PageToolbar>
        <Input
          allowClear
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("search")}
          aria-label={t("search")}
          prefix={<Search className="size-4 text-muted-foreground" />}
          className="sm:max-w-80"
        />
        <ClearableSelect
          value={category}
          onChange={setCategory}
          placeholder={t("allCategories")}
          ariaLabel={t("category")}
          options={DOCUMENT_CATEGORIES.map((c) => ({ value: c.value, label: t(`cat_${c.value}`) }))}
          className="sm:w-48"
        />
        <DateRangePicker from={dates.from} to={dates.to} onChange={setDates} placeholder={t("allDates")} />
        <ClearFilters
          show={filtered}
          onClick={() => {
            setQ("");
            setCategory("");
            setDates({ from: "", to: "" });
          }}
        />
      </PageToolbar>

      {groups.length ? (
        groups.map((g) => (
          <section key={g.value} aria-labelledby={`cat-${g.value}`} className="flex flex-col gap-3">
            <h2 id={`cat-${g.value}`} className="flex items-center gap-2 font-semibold">
              <StatusTag color={g.color} label={t(`cat_${g.value}`)} />
              <span className="text-sm font-normal text-muted-foreground tabular-nums">{g.docs.length}</span>
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {g.docs.map((d) => (
                <DocumentCard key={d.id} doc={d} isAdmin={isAdmin} />
              ))}
            </ul>
          </section>
        ))
      ) : (
        <div className="surface py-10">
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={filtered ? t("noMatch") : t("empty")} />
        </div>
      )}
    </Page>
  );
}

/** Thẻ tài liệu: cả thẻ bấm được (link phủ thẻ), nút thao tác admin nằm trên link. */
function DocumentCard({ doc: d, isAdmin }: { doc: DocumentListItem; isAdmin: boolean }) {
  const t = useTranslations("documents");
  const tu = useTranslations("users");
  const router = useRouter();
  const confirm = useConfirm();

  const remove = () =>
    confirm({
      title: t("deleteConfirm"),
      content: d.title,
      okText: t("delete"),
      cancelText: t("cancel"),
      onOk: async () => {
        const res = await deleteDocument(d.id);
        if (res.error !== undefined) toast.error(res.error);
        else toast.success(t("deleted"));
      },
    });

  return (
    <li className="surface relative flex flex-col gap-3 p-4 transition-shadow hover:shadow-md focus-within:shadow-md">
      <div className="flex items-start gap-2">
        <Link
          href={`/documents/${d.id}`}
          className="line-clamp-2 min-w-0 flex-1 font-medium text-foreground! after:absolute after:inset-0 after:rounded-[inherit]"
        >
          {d.title}
        </Link>
        {d.video_path ? (
          <Clapperboard className="mt-0.5 size-4 shrink-0 text-primary" role="img" aria-label="Video">
            <title>Video</title>
          </Clapperboard>
        ) : null}
        {d.pdf_path ? (
          <FileText className="mt-0.5 size-4 shrink-0 text-destructive" role="img" aria-label="PDF">
            <title>PDF</title>
          </FileText>
        ) : null}
        {isAdmin ? (
          <div className="relative z-10 -me-2 -mt-1">
            <RowActions
              label={t("actions")}
              items={[
                { icon: <Pencil className="size-4" />, label: t("edit"), onSelect: () => router.push(`/documents/${d.id}/edit`) },
                { icon: <Trash2 className="size-4" />, label: t("delete"), danger: true, onSelect: remove },
              ]}
            />
          </div>
        ) : null}
      </div>

      {isAdmin ? (
        <p className="line-clamp-1 text-xs text-muted-foreground">
          {t("colDepartments")}:{" "}
          {d.departments.length ? d.departments.map((dep) => tu(`dept_${dep}`)).join(", ") : t("allDepartments")}
        </p>
      ) : null}

      <div className="mt-auto flex items-center gap-2 text-xs text-muted-foreground">
        <UserAvatar src={d.author?.avatar_url} size={20} />
        <span className="min-w-0 truncate">{d.author?.user_name ?? "—"}</span>
        <span aria-hidden>·</span>
        <span className="whitespace-nowrap tabular-nums">{dayjs(d.created_at).format("DD/MM/YYYY")}</span>
        <span className="ms-auto flex items-center gap-3 tabular-nums">
          <span className="flex items-center gap-1" title={t("likes")}>
            <Heart className="size-3.5" />
            {d.likes[0]?.count ?? 0}
          </span>
          <span className="flex items-center gap-1" title={t("comments")}>
            <MessageSquare className="size-3.5" />
            {d.comments[0]?.count ?? 0}
          </span>
        </span>
      </div>
    </li>
  );
}
