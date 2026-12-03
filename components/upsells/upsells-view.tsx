"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { TableProps } from "antd";
import { ClipboardList, HandCoins, ReceiptText, TrendingUp, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import dayjs from "dayjs";
import { DASH, StatusTag } from "@/components/common/cells";
import { ClearableSelect } from "@/components/common/clearable-select";
import { DateRangePicker } from "@/components/common/date-picker";
import { DataTable } from "@/components/common/data-table";
import { ClearFilters, SearchInput } from "@/components/common/filter-controls";
import { NameButton, NamePhone } from "@/components/common/name-phone";
import { StatCard } from "@/components/common/stat-card";
import { staffLabel, staffName, type StaffRef } from "@/components/common/user-avatar";
import { useCustomer360 } from "@/components/customers/customer-360/customer-360-modal";
import { Page, PageHeader, PageToolbar } from "@/components/layout/page";
import { kindText, TourStatusTag } from "@/components/tour/tour-drawer";
import { formatRupiah } from "@/lib/currency";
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
type Kind = "tour" | "upsale";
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
  me: { id: string; isAdmin: boolean };
  range: DateRange;
  rows: UpsellRow[];
  tours: HistoryTour[];
  staff: StaffRef[];
}) {
  const t = useTranslations("upsells");
  const tt = useTranslations("tour");
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [person, setPerson] = useState("");
  const [kind, setKind] = useState("");
  // Sales không làm tour → không có tour nào: ẩn cột / lọc / thẻ số của tour.
  const hasTours = tours.length > 0;

  const all: Row[] = [
    ...tours.map((x): Row => ({ key: `t:${x.id}`, at: x.tour_date, kind: "tour", tour: x })),
    ...rows.map((x): Row => ({ key: `u:${x.id}`, at: dayjs(x.created_at).format("YYYY-MM-DD HH:mm"), kind: "upsale", upsale: x })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const shown = all.filter((r) => (!kind || r.kind === kind) && (!person || peopleOf(r).includes(person))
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
      ? <span className={`tabular-nums ${voided(r.upsale) ? "line-through opacity-60" : ""}`}>{formatRupiah(r.upsale.price)}</span>
      : r.tour.item ? <span className="tabular-nums">{formatRupiah(r.tour.item.price)}</span> : DASH },
    { title: t("commission"), width: 130, align: "right", hidden: !hasTours, render: (_, r) => r.kind === "tour"
      ? <span className="tabular-nums">{formatRupiah(commission(r.tour))}</span> : DASH },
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
    <PageHeader title={t("title")} />
    <div className={`grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 ${hasTours ? "lg:grid-cols-5" : ""}`}>
      {hasTours ? <>
        <StatCard label={t("tourCount")} value={shownTours.length} icon={ClipboardList} />
        <StatCard label={t("commissionTotal")} value={formatRupiah(shownTours.reduce((s, x) => s + commission(x), 0))} icon={ReceiptText} iconTone="info" />
      </> : null}
      <StatCard label={t("count")} value={valid.length} icon={TrendingUp} />
      <StatCard label={t("sharedCount")} value={shared} icon={Users} iconTone="info" />
      <div className="col-span-2 sm:col-span-1">
        <StatCard label={t("total")} value={formatRupiah(total)} icon={HandCoins} iconTone="success" />
      </div>
    </div>
    <PageToolbar>
      <DateRangePicker from={range.from} to={range.to} allowClear={false}
        onChange={(r) => r.from && router.push(`/upsells?from=${r.from}&to=${r.to || r.from}`)} />
      <SearchInput value={search} placeholder={t("search")} onChange={setSearch} />
      {hasTours ? <ClearableSelect className="min-w-36" value={kind} ariaLabel={t("kind")} placeholder={t("allKinds")}
        onChange={setKind} options={(["tour", "upsale"] as const satisfies readonly Kind[]).map((k) => ({
          value: k, label: t(k === "tour" ? "kindTour" : "kindUpsale"),
        }))} /> : null}
      {me.isAdmin ? <ClearableSelect className="min-w-48" value={person} ariaLabel={t("staff")} placeholder={t("allStaff")}
        onChange={setPerson} options={people} /> : null}
      <ClearFilters show={!!(search || person || kind)} onClick={() => { setSearch(""); setPerson(""); setKind(""); }} />
    </PageToolbar>
    <DataTable<Row> rowKey="key" columns={columns} dataSource={shown} empty={t("empty")} />
    {c360.modal}
  </Page>;
}
