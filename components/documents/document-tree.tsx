"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ConfigProvider, Menu, type MenuProps } from "antd";
import { FileText, Folder, Users } from "lucide-react";

import { DOCUMENT_CATEGORIES } from "@/lib/document-categories";
import type { NavDocument } from "@/types/document";

// Tầng bộ phận: leader gộp vào nhóm gốc (Sales Leader → Sales) để tài liệu không lặp; "all" = không giới hạn bộ phận.
const TEAMS = ["all", "telesales", "sales", "technician", "customer_care"] as const;
const teamsOf = (d: NavDocument): string[] =>
  d.departments.length ? [...new Set(d.departments.map((x) => x.replace(/_leader$/, "")))] : ["all"];
const docKey = (d: NavDocument, team: string) => `doc:${d.category}:${team}:${d.id}`;
// Cây phẳng như Lark: không nền xám cho nhánh con, không nền tím cho mục đang xem (chỉ đổi màu chữ).
const FLAT = { components: { Menu: { subMenuItemBg: "transparent", itemSelectedBg: "transparent" } } };

/** Cây tài liệu cột trái trang xem: danh mục › bộ phận › tài liệu (chỉ nhánh có tài liệu). Mở sẵn nhánh đang xem. */
export function DocumentTree({ documents, currentId }: { documents: readonly NavDocument[]; currentId: string }) {
  const t = useTranslations();
  const current = documents.find((d) => d.id === currentId);

  const items: MenuProps["items"] = DOCUMENT_CATEGORIES.flatMap(({ value }) => {
    const docs = documents.filter((d) => d.category === value);
    if (!docs.length) return [];
    return [
      {
        key: `cat:${value}`,
        icon: <Folder className="size-4" />,
        label: t(`documents.cat_${value}`),
        children: TEAMS.flatMap((team) => {
          const teamDocs = docs.filter((d) => teamsOf(d).includes(team));
          if (!teamDocs.length) return [];
          return [
            {
              key: `cat:${value}:${team}`,
              icon: <Users className="size-4" />,
              label: team === "all" ? t("documents.allDepartments") : t(`users.dept_${team}`),
              children: teamDocs.map((d) => ({
                key: docKey(d, team),
                icon: <FileText className="size-3.5" />,
                title: d.title,
                label: <Link href={`/documents/${d.id}`} prefetch={false}>{d.title}</Link>,
              })),
            },
          ];
        }),
      },
    ];
  });

  return (
    <nav aria-label={t("documents.title")} className="py-2">
      <ConfigProvider theme={FLAT}>
        <Menu
          mode="inline"
          items={items}
          // Tài liệu thuộc nhiều bộ phận hiện ở nhiều nhánh → tô sáng mọi chỗ.
          selectedKeys={current ? teamsOf(current).map((team) => docKey(current, team)) : []}
          defaultOpenKeys={current ? [`cat:${current.category}`, `cat:${current.category}:${teamsOf(current)[0]}`] : []}
          className="border-e-0! bg-transparent!"
        />
      </ConfigProvider>
    </nav>
  );
}
