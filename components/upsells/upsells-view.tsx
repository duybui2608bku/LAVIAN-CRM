"use client";

import { Fragment, useState } from "react";
import { Empty, type TableProps } from "antd";
import { ClipboardList, HandCoins, ReceiptText, TrendingUp, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import dayjs from "dayjs";
import { DASH, StatusTag } from "@/components/common/cells";
import { ClearableSelect } from "@/components/common/clearable-select";
import { DateRangePicker } from "@/components/common/date-picker";
import { DataTable } from "@/components/common/data-table";
import { FormDrawer } from "@/components/common/form-drawer";
import { ClearFilters, SearchInput } from "@/components/common/filter-controls";
import { NameButton, NamePhone } from "@/components/common/name-phone";
import { StatCard } from "@/components/common/stat-card";
import { staffLabel, staffName, type StaffRef } from "@/components/common/user-avatar";
import { useCustomer360 } from "@/components/customers/customer-360/customer-360-modal";
import { Page, PageToolbar } from "@/components/layout/page";
import { kindText, TourStatusTag } from "@/components/tour/tour-drawer";
import { useMoney } from "@/hooks/use-money";
import { formatIdr, idrToVnd, reportCurrency, toVnd } from "@/lib/currency";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { useRangeNav } from "@/hooks/use-range-nav";
import type { DateRange } from "@/lib/date-presets";
import { matchesNameOrPhone } from "@/lib/customers";
import { tourCommission } from "@/lib/tours";
import type { Tour } from "@/types/tour";

/** 1 DV upsale (bán thêm vào thẻ) — join tên DV + thẻ + khách. */
export type UpsellRow = {
  id: string;
  price: number;
  refunded_at: string | null;
  created_by: string | null;
  shared_sales_id: string | null;
  created_at: string;
  service: { name: string } | null;
  card: { code: string; cancelled_at: string | null; refunded_at: string | null; customer: UpsellCustomer | null } | null;
};

/** 1 tour đã làm (có Master, không dự kiến) — join DV, khách, dòng thẻ (giá → công Master) + mã thẻ. */
export type HistoryTour = Pick<Tour, "id" | "tour_date" | "service_detail" | "service_session" | "confirmed_at" | "planned">
  & { technician_id: string; service: { name: string } | null; customer: UpsellCustomer | null;
    item: { price: number; card: { code: string } | null } | null };

type UpsellCustomer = { id: string; full_name: string; phone: string };
/** Dòng bảng gộp: `at` = khoá sắp xếp (tour theo ngày làm, upsale theo giờ bán). */
type Row = { key: string; at: string } & ({ kind: "tour"; tour: HistoryTour } | { kind: "upsale"; upsale: UpsellRow });

/** DV không còn tính: đã hoàn DV, hoặc thẻ huỷ / hoàn cả thẻ. */
const voided = (r: UpsellRow) => !!(r.refunded_at || r.card?.cancelled_at || r.card?.refunded_at);
const commission = (x: HistoryTour) => tourCommission({ bill_amount: x.item?.price ?? null, service_detail: x.service_detail });
const customerOf = (r: Row) => (r.kind === "tour" ? r.tour.customer : r.upsale.card?.customer) ?? null;
const peopleOf = (r: Row) => (r.kind === "tour" ? [r.tour.technician_id] : [r.upsale.created_by, r.upsale.shared_sales_id]);

/**
 * Lịch sử tour & upsale theo khoảng ngày: Master xem tour mình làm + DV mình bán thêm; Sales xem DV mình bán / được chia tour;
 * admin xem tất cả + lọc nhân viên. Tag Loại phân biệt Tour / Upsale. Tổng upsale bỏ DV đã hoàn / thẻ huỷ.
 */
export function UpsellsView({ me, range, rows, tours, staff }: {
  /** vnd: Master (người Việt) luôn xem tiền VND, người khác theo ngôn ngữ. */
  me: { id: string; isAdmin: boolean; vnd: boolean };
  range: DateRange;
  rows: UpsellRow[];
  tours: HistoryTour[];
  staff: StaffRef[];
}) {
  const t = useTranslations("upsells");
  const tt = useTranslations("tour");
  const { range: shownRange, pending: loading, goRange } = useRangeNav("/upsells", range);
  const [search, setSearch] = useState("");
  const [person, setPerson] = useState("");
  const [detail, setDetail] = useState<Row | null>(null);
  const fmtMoney = useMoney();
  const money = me.vnd ? toVnd : fmtMoney;
  const vnd = reportCurrency(useLocale()) === "VND" || me.vnd;
  const mobile = useIsMobile();
  // Sales không làm tour → không có tour nào: ẩn cột / lọc / thẻ số của tour.
  const hasTours = tours.length > 0;

  const all: Row[] = [
    ...tours.map((x): Row => ({ key: `t:${x.id}`, at: x.tour_date, kind: "tour", tour: x })),
    ...rows.map((x): Row => ({ key: `u:${x.id}`, at: dayjs(x.created_at).format("YYYY-MM-DD HH:mm"), kind: "upsale", upsale: x })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const shown = all.filter((r) => (!person || peopleOf(r).includes(person))
    && matchesNameOrPhone(customerOf(r)?.full_name ?? "", customerOf(r)?.phone ?? "", search));
  const shownTours = shown.flatMap((r) => (r.kind === "tour" ? [r.tour] : []));
  const valid = shown.flatMap((r) => (r.kind === "upsale" && !voided(r.upsale) ? [r.upsale] : []));
  const total = valid.reduce((s, r) => s + r.price, 0);
  const shared = valid.filter((r) => r.shared_sales_id).length;
  // Admin: lọc theo Master / người bán / Sales chia tour — chỉ người có trong danh sách đang xem.
  const ids = new Set(all.flatMap(peopleOf));
  const people = staff.filter((s) => ids.has(s.id)).map((s) => ({ value: s.id, label: staffLabel(s) }));
  const c360 = useCustomer360({ ids: shown.flatMap((r) => customerOf(r)?.id ?? []), staff });

  const columns: TableProps<Row>["columns"] = [
    { title: t("kind"), width: 100, hidden: !hasTours, render: (_, r) => r.kind === "tour"
      ? <StatusTag color="blue" label={t("kindTour")} /> : <StatusTag color="purple" label={t("kindUpsale")} /> },
    { title: t("date"), width: 130, render: (_, r) => <span className="tabular-nums">
      {r.kind === "tour" ? dayjs(r.tour.tour_date).format("DD/MM/YYYY") : dayjs(r.upsale.created_at).format("DD/MM/YYYY HH:mm")}
    </span> },
    { title: t("customer"), render: (_, r) => { const c = customerOf(r); return <NamePhone title={c?.full_name} phone={c?.phone}
      name={c ? <NameButton label={tt("openProfile")} onClick={() => c360.open(c.id)}>{c.full_name}</NameButton> : "—"} />; } },
    { title: t("card"), width: 120, render: (_, r) => <span className="font-medium">
      {(r.kind === "tour" ? r.tour.item?.card?.code : r.upsale.card?.code) ?? "—"}
    </span> },
    { title: t("service"), render: (_, r) => {
      if (r.kind === "upsale") return r.upsale.service?.name ?? "—";
      const detail = kindText(tt, r.tour);
      return <>{r.tour.service?.name ?? "—"}{detail ? <span className="text-muted-foreground"> · {detail}</span> : null}</>;
    } },
    // Upsale: giá DV bán thêm. Tour: giá dòng thẻ — cơ sở tính Công (không cộng vào tổng upsale).
    { title: t("price"), width: 130, align: "right", render: (_, r) => r.kind === "upsale"
      ? <span className={`tabular-nums ${voided(r.upsale) ? "line-through opacity-60" : ""}`}>{money(r.upsale.price)}</span>
      : r.tour.item ? <span className="tabular-nums">{money(r.tour.item.price)}</span> : DASH },
    { title: t("commission"), width: 130, align: "right", hidden: !hasTours, render: (_, r) => r.kind === "tour"
      ? <span className="tabular-nums">{money(commission(r.tour))}</span> : DASH },
    { title: hasTours ? t("person") : t("seller"), width: 170, render: (_, r) =>
      staffName(staff, r.kind === "tour" ? r.tour.technician_id : r.upsale.created_by) },
    { title: t("sharedSales"), width: 170, render: (_, r) => r.kind === "upsale" ? staffName(staff, r.upsale.shared_sales_id) : DASH },
    // Upsale: màu khớp tag trạng thái thẻ (CardStatusTag) — hoàn = cam, huỷ = đỏ, còn hiệu lực = xanh lá. Tour: trạng thái tour.
    { title: t("status"), width: 140, render: (_, r) => {
      if (r.kind === "tour") return <TourStatusTag tour={{ technician_id: r.tour.technician_id, confirmed_at: r.tour.confirmed_at, planned: r.tour.planned }} />;
      const u = r.upsale;
      return u.refunded_at ? <StatusTag color="orange" label={t("refunded")} />
        : u.card?.cancelled_at ? <StatusTag color="red" label={t("cancelled")} />
        : u.card?.refunded_at ? <StatusTag color="orange" label={t("cardRefunded")} />
        : <StatusTag color="green" label={t("valid")} />;
    } },
  ];

  return <Page>
    <div className={`fade-load grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 ${loading ? "is-loading" : ""} ${hasTours ? "lg:grid-cols-5" : ""}`}>
      {hasTours ? <>
        <StatCard label={t("tourCount")} value={shownTours.length} icon={ClipboardList} />
        <StatCard label={t("commissionTotal")} value={money(shownTours.reduce((s, x) => s + commission(x), 0))} icon={ReceiptText} iconTone="info" />
      </> : null}
      <StatCard label={t("count")} value={valid.length} icon={TrendingUp} />
      <StatCard label={t("sharedCount")} value={shared} icon={Users} iconTone="info" />
      <div className="col-span-2 sm:col-span-1">
        <StatCard label={t("total")} value={money(total)} icon={HandCoins} iconTone="success" />
      </div>
    </div>
    <PageToolbar>
      <DateRangePicker from={shownRange.from} to={shownRange.to} allowClear={false}
        onChange={goRange} />
      <SearchInput value={search} placeholder={t("search")} onChange={setSearch} />
      {me.isAdmin ? <ClearableSelect value={person} ariaLabel={t("staff")} placeholder={t("allStaff")}
        onChange={setPerson} options={people} /> : null}
      <ClearFilters show={!!(search || person)} onClick={() => { setSearch(""); setPerson(""); }} />
    </PageToolbar>
    {/* Điện thoại: bảng gọn 1 dòng / mục để lướt nhanh, bấm dòng mới xem đủ cột. PC: bảng đầy đủ. */}
    {mobile ? <div className={`fade-load ${loading ? "is-loading" : ""}`}>
        <CompactTable rows={shown} hasTours={hasTours} vnd={vnd} onOpen={setDetail} />
      </div>
      : <DataTable<Row> rowKey="key" columns={columns} dataSource={shown} loading={loading} empty={t("empty")} />}
    {detail ? <FormDrawer open onClose={() => setDetail(null)}
      title={detail.kind === "tour" ? t("kindTour") : t("kindUpsale")}>
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-sm">
        {columns.filter((c) => !c.hidden && c !== columns[0]).map((c, i) => <Fragment key={i}>
          <dt className="text-muted-foreground">{c.title as React.ReactNode}</dt>
          <dd className="min-w-0">{c.render?.(null, detail, 0) as React.ReactNode}</dd>
        </Fragment>)}
      </dl>
    </FormDrawer> : null}
    {c360.modal}
  </Page>;
}

/** Bảng gọn điện thoại: Ngày · Loại · Khách · Giá · Công (không ký hiệu). Sales không có tour → ẩn Loại + Công. */
function CompactTable({ rows, hasTours, vnd, onOpen }: { rows: Row[]; hasTours: boolean; vnd: boolean; onOpen: (row: Row) => void }) {
  const t = useTranslations("upsells");
  if (!rows.length) return <div className="surface py-10"><Empty description={t("empty")} /></div>;
  const th = "px-2 py-2 font-medium";
  // Số không ký hiệu cho gọn.
  const num = (idr: number) => formatIdr(vnd ? idrToVnd(idr) : idr);
  return <div className="surface overflow-hidden">
    <table className="w-full text-xs">
      <thead className="sticky top-0 bg-card text-muted-foreground">
        <tr className="border-b border-border text-left">
          <th className={th}>{t("date")}</th>
          {hasTours ? <th className={th}>{t("kind")}</th> : null}
          <th className={th}>{t("customer")}</th>
          <th className={`${th} text-right`}>{t("price")}</th>
          {hasTours ? <th className={`${th} text-right`}>{t("commission")}</th> : null}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const tour = r.kind === "tour" ? r.tour : null;
          const price = tour ? tour.item?.price : r.kind === "upsale" ? r.upsale.price : null;
          const off = r.kind === "upsale" && voided(r.upsale);
          return <tr key={r.key} tabIndex={0} role="button" onClick={() => onOpen(r)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(r); } }}
            className="cursor-pointer border-b border-border last:border-0 active:bg-muted/60">
            <td className="px-2 py-2.5 whitespace-nowrap tabular-nums text-muted-foreground">{dayjs(r.at).format("DD/MM")}</td>
            {hasTours ? <td className={`px-2 py-2.5 font-medium whitespace-nowrap ${tour ? "text-info" : "text-primary"}`}>
              {tour ? t("kindTour") : t("kindUpsale")}</td> : null}
            {/* max-w-0 + w-full: cột Khách chiếm phần còn lại, tên dài thì cắt "…". */}
            <td className="w-full max-w-0 truncate px-2 py-2.5 text-sm">{customerOf(r)?.full_name ?? "—"}</td>
            <td className={`px-2 py-2.5 text-right whitespace-nowrap tabular-nums ${off ? "line-through opacity-60" : ""}`}>
              {price == null ? DASH : num(price)}</td>
            {hasTours ? <td className="px-2 py-2.5 text-right font-medium whitespace-nowrap tabular-nums">
              {tour ? num(commission(tour)) : DASH}</td> : null}
          </tr>;
        })}
      </tbody>
    </table>
  </div>;
}
