"use client";

import { useState } from "react";
import { Select, type TableProps } from "antd";
import dayjs from "dayjs";
import { useFormatter, useTranslations } from "next-intl";

import { AppDrawer } from "@/components/common/app-drawer";
import { DASH, DateTimeCell } from "@/components/common/cells";
import { DataTable } from "@/components/common/data-table";
import { DateRangeFilter } from "@/components/common/date-range-filter";
import { ClearFilters } from "@/components/common/filter-controls";
import { NamePhone } from "@/components/common/name-phone";
import { StatCard } from "@/components/common/stat-card";
import { staffLabel, staffName, type StaffRef } from "@/components/common/user-avatar";
import { Page, PageToolbar } from "@/components/layout/page";
import { AverageStars, RatingTabs, Stars } from "@/components/ratings/rating-parts";
import { useRangeNav } from "@/hooks/use-range-nav";
import { isLocale, localeLabels } from "@/i18n/config";
import type { DateRange } from "@/lib/date-presets";
import type { ReviewSource } from "@/lib/external-reviews";
import { averageStars, RATING_PARTS, type Rating, type RatingPart } from "@/lib/ratings";
import { cn } from "@/lib/utils";

const personOf = (r: Rating, part: RatingPart) => (part === "place" ? null : r[`${part}_id`]);

/** Khách của lịch gắn với link riêng; link chung là ẩn danh. */
const customerCell = ({ visit }: Rating) => visit?.customer ? <NamePhone name={visit.customer.full_name} phone={visit.customer.phone} /> : DASH;

/** Trang Đánh giá của khách (openspec `customer-ratings`), chỉ quản trị viên. */
export function RatingsView({ rows, staff, range, sources }: { rows: Rating[]; staff: StaffRef[]; range: DateRange; sources: ReviewSource[] }) {
  const t = useTranslations("ratings");
  const format = useFormatter();
  const { range: shownRange, pending: loading, goRange } = useRangeNav("/ratings", range);
  const [sales, setSales] = useState<string | undefined>();
  const [master, setMaster] = useState<string | undefined>();
  const [open, setOpen] = useState<Rating | null>(null);

  const shown = rows.filter((r) => (!sales || r.sales_id === sales) && (!master || r.master_id === master));
  // Chỉ người có đánh giá trong khoảng ngày.
  const people = (key: "sales_id" | "master_id") => {
    const ids = new Set(rows.map((r) => r[key]));
    return staff.filter((s) => ids.has(s.id)).map((s) => ({ value: s.id, label: staffLabel(s), title: s.user_name }));
  };

  const columns: TableProps<Rating>["columns"] = [
    { title: t("colTime"), width: 110, render: (_, r) => <DateTimeCell value={r.created_at} /> },
    { title: t("customer"), width: 200, render: (_, r) => customerCell(r) },
    ...RATING_PARTS.map((part) => ({
      title: t(part),
      render: (_: unknown, r: Rating) => <div className="min-w-0 leading-tight">
        <div className="flex min-w-0 items-center gap-2">
          <Stars value={r[`${part}_stars`]} />
          {part !== "place" && staffName(staff, personOf(r, part))}
        </div>
        {r[`${part}_comment`] && <div className="mt-1 text-xs wrap-break-word text-muted-foreground">{r[`${part}_comment`]}</div>}
      </div>,
    })),
  ];

  return <Page>
    <RatingTabs active="link" sources={sources} />
    <PageToolbar>
      <DateRangeFilter value={shownRange} onChange={goRange} />
      <Select allowClear showSearch={{ optionFilterProp: "title" }} placeholder={t("allSales")} value={sales} onChange={setSales} options={people("sales_id")} />
      <Select allowClear showSearch={{ optionFilterProp: "title" }} placeholder={t("allMasters")} value={master} onChange={setMaster} options={people("master_id")} />
      <ClearFilters show={!!(sales || master)} onClick={() => { setSales(undefined); setMaster(undefined); }} />
    </PageToolbar>
    <div className={cn("fade-load grid grid-cols-2 gap-3 lg:grid-cols-4", loading && "is-loading")}>
      <StatCard label={t("count")} value={format.number(shown.length)} />
      {RATING_PARTS.map((part) => <StatCard key={part} label={t(part)} value={<AverageStars value={averageStars(shown, part)} />} />)}
    </div>
    {/* Chia đều bề ngang cho 3 mục để góp ý xuống dòng, hiện đủ chữ. */}
    <DataTable<Rating> tableLayout="fixed" scroll={{ x: 1000 }} columns={columns} dataSource={shown} loading={loading} empty={t("empty")}
      mobileCard={(r) => <div className="flex min-w-0 flex-col gap-2">
        <span className="text-xs text-muted-foreground tabular-nums">{dayjs(r.created_at).format("DD/MM/YYYY HH:mm")}</span>
        {r.visit?.customer && customerCell(r)}
        {RATING_PARTS.map((part) => <div key={part} className="min-w-0">
          <div className="flex min-w-0 items-center justify-between gap-2">
            {part === "place" ? <span>{t(part)}</span> : staffName(staff, personOf(r, part))}
            <Stars value={r[`${part}_stars`]} />
          </div>
          {r[`${part}_comment`] && <div className="text-xs wrap-break-word text-muted-foreground">{r[`${part}_comment`]}</div>}
        </div>)}
      </div>}
      onRow={(r) => ({ onClick: () => setOpen(r), className: "cursor-pointer" })} />
    <AppDrawer open={!!open} onClose={() => setOpen(null)} size={420} title={t("detail")}>
      {open && <div className="flex flex-col gap-5 text-sm leading-relaxed">
        {open.visit?.customer && customerCell(open)}
        {RATING_PARTS.map((part) => <div key={part} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2 font-medium">{t(part)}<Stars value={open[`${part}_stars`]} /></div>
          {part !== "place" && staffName(staff, personOf(open, part))}
          {open[`${part}_comment`] && <p className="m-0 wrap-break-word whitespace-pre-line">{open[`${part}_comment`]}</p>}
        </div>)}
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-border pt-4 text-xs">
          <dt className="text-muted-foreground">{t("colTime")}</dt><dd className="m-0 tabular-nums">{dayjs(open.created_at).format("DD/MM/YYYY HH:mm:ss")}</dd>
          <dt className="text-muted-foreground">{t("language")}</dt><dd className="m-0">{isLocale(open.locale) ? localeLabels[open.locale] : DASH}</dd>
          <dt className="text-muted-foreground">{t("device")}</dt><dd className="m-0 wrap-break-word">{open.device || DASH}</dd>
        </dl>
      </div>}
    </AppDrawer>
  </Page>;
}
