"use client";

import { Tabs } from "antd";
import { useTranslations } from "next-intl";

import type { StaffRef } from "@/components/common/user-avatar";
import { TelesalesKpiView } from "@/components/reports/telesales-kpi-view";

/** 2 tab của trang Hiệu suất cá nhân. Tab KPI chỉ tải số khi mở lần đầu; đổi tab giữ nguyên bộ lọc của từng tab. */
export function PerformanceTabs({ overview, ...kpi }: { overview: React.ReactNode; staff: StaffRef[] | null; initialStaff: string; canSet: boolean }) {
  const t = useTranslations("performance.tabs");
  const pane = (children: React.ReactNode) => <div className="flex flex-col gap-4">{children}</div>;
  return <Tabs items={[
    { key: "overview", label: t("overview"), children: pane(overview) },
    { key: "kpi", label: t("kpi"), children: pane(<TelesalesKpiView {...kpi} />) },
  ]} />;
}
