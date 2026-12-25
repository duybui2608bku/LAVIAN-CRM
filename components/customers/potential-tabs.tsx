"use client";

import Link from "next/link";
import { Tabs } from "antd";
import { useTranslations } from "next-intl";

import { useCan } from "@/components/common/permissions";

/** 2 tab của Quản lý khách hàng: Danh sách · Lý do chưa đặt lịch. Người không có quyền xem lý do (Telesales) thì không thấy thanh tab. */
export function PotentialTabs({ active }: { active: "list" | "analysis" }) {
  const t = useTranslations("potential.view");
  if (!useCan()("telesales.view")) return null;
  return <Tabs activeKey={active} tabBarStyle={{ margin: 0 }} items={[
    { key: "list", label: <Link href="/customers/potential" className="text-inherit!">{t("list")}</Link> },
    { key: "analysis", label: <Link href="/customers/potential/analysis" className="text-inherit!">{t("analysis")}</Link> },
  ]} />;
}
