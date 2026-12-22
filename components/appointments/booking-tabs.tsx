"use client";

import Link from "next/link";
import { Tabs } from "antd";
import { useTranslations } from "next-intl";

import { useCan } from "@/components/common/permissions";

/** 2 tab của Quản lý đặt lịch: Danh sách · Kiểm tra booking. Người không có quyền kiểm tra (Telesales) thì không thấy thanh tab. */
export function BookingTabs({ active }: { active: "list" | "check" }) {
  const t = useTranslations("bookings.view");
  if (!useCan()("telesales.view")) return null;
  return <Tabs activeKey={active} tabBarStyle={{ margin: 0 }} items={[
    { key: "list", label: <Link href="/customers/bookings" className="text-inherit!">{t("list")}</Link> },
    { key: "check", label: <Link href="/customers/bookings/check" className="text-inherit!">{t("check")}</Link> },
  ]} />;
}
