"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DatePicker, type TableProps } from "antd";
import { HandCoins, TrendingUp, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import dayjs from "dayjs";
import { StatusTag } from "@/components/common/cells";
import { ClearableSelect } from "@/components/common/clearable-select";
import { DataTable } from "@/components/common/data-table";
import { ClearFilters, SearchInput } from "@/components/common/filter-controls";
import { NamePhone } from "@/components/common/name-phone";
import { StatCard } from "@/components/common/stat-card";
import { staffLabel, staffName, type StaffRef } from "@/components/common/user-avatar";
import { Page, PageHeader, PageToolbar } from "@/components/layout/page";
import { formatRupiah } from "@/lib/currency";
import { matchesNameOrPhone } from "@/lib/customers";

/** 1 DV upsale (bán thêm vào thẻ) — join tên DV + thẻ + khách. */
export type UpsellRow = {
  id: string;
  price: number;
  refunded_at: string | null;
  created_by: string | null;
  shared_sales_id: string | null;
  created_at: string;
  service: { name: string } | null;
  card: { code: string; cancelled_at: string | null; refunded_at: string | null; customer: { full_name: string; phone: string } | null } | null;
};

/** DV không còn tính: đã hoàn DV, hoặc thẻ huỷ / hoàn cả thẻ. */
const voided = (r: UpsellRow) => !!(r.refunded_at || r.card?.cancelled_at || r.card?.refunded_at);

/**
 * Lịch sử upsale theo tháng: Master / Sales xem DV mình bán thêm hoặc được chia tour; admin xem tất cả + lọc nhân viên.
 * Tổng tiền bỏ DV đã hoàn / thẻ huỷ.
 */
export function UpsellsView({ me, month, rows, staff }: {
  me: { id: string; isAdmin: boolean };
  month: string;
  rows: UpsellRow[];
  staff: StaffRef[];
}) {
  const t = useTranslations("upsells");
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [person, setPerson] = useState("");

  const shown = rows.filter((r) => (!person || r.created_by === person || r.shared_sales_id === person)
    && matchesNameOrPhone(r.card?.customer?.full_name ?? "", r.card?.customer?.phone ?? "", search));
  const valid = shown.filter((r) => !voided(r));
  const total = valid.reduce((s, r) => s + r.price, 0);
  const shared = valid.filter((r) => r.shared_sales_id).length;
  // Admin: lọc theo người bán / Sales chia tour — chỉ người có trong danh sách tháng này.
  const ids = new Set(rows.flatMap((r) => [r.created_by, r.shared_sales_id]));
  const people = staff.filter((s) => ids.has(s.id)).map((s) => ({ value: s.id, label: staffLabel(s) }));

  const columns: TableProps<UpsellRow>["columns"] = [
    { title: t("date"), width: 130, render: (_, r) => <span className="tabular-nums">{dayjs(r.created_at).format("DD/MM/YYYY HH:mm")}</span> },
    { title: t("customer"), render: (_, r) => <NamePhone name={r.card?.customer?.full_name ?? "—"} phone={r.card?.customer?.phone} /> },
    { title: t("card"), width: 120, render: (_, r) => <span className="font-medium">{r.card?.code ?? "—"}</span> },
    { title: t("service"), render: (_, r) => r.service?.name ?? "—" },
    { title: t("price"), width: 140, align: "right", render: (_, r) =>
      <span className={`tabular-nums ${voided(r) ? "line-through opacity-60" : ""}`}>{formatRupiah(r.price)}</span> },
    { title: t("seller"), width: 170, render: (_, r) => staffName(staff, r.created_by) },
    { title: t("sharedSales"), width: 170, render: (_, r) => staffName(staff, r.shared_sales_id) },
    // Màu khớp tag trạng thái thẻ (CardStatusTag): hoàn = cam, huỷ = đỏ, còn hiệu lực = xanh lá.
    { title: t("status"), width: 120, render: (_, r) => r.refunded_at ? <StatusTag color="orange" label={t("refunded")} />
      : r.card?.cancelled_at ? <StatusTag color="red" label={t("cancelled")} />
      : r.card?.refunded_at ? <StatusTag color="orange" label={t("cardRefunded")} />
      : <StatusTag color="green" label={t("valid")} /> },
  ];

  return <Page>
    <PageHeader title={t("title")} />
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
      <StatCard label={t("count")} value={valid.length} icon={TrendingUp} />
      <StatCard label={t("sharedCount")} value={shared} icon={Users} iconTone="info" />
      <div className="col-span-2 sm:col-span-1">
        <StatCard label={t("total")} value={formatRupiah(total)} icon={HandCoins} iconTone="success" />
      </div>
    </div>
    <PageToolbar>
      <DatePicker picker="month" value={dayjs(`${month}-01`)} allowClear={false} format="MM/YYYY" aria-label={t("month")}
        inputReadOnly onChange={(d) => d && router.push(`/upsells?month=${d.format("YYYY-MM")}`)} />
      <SearchInput value={search} placeholder={t("search")} onChange={setSearch} />
      {me.isAdmin ? <ClearableSelect className="min-w-48" value={person} ariaLabel={t("staff")} placeholder={t("allStaff")}
        onChange={setPerson} options={people} /> : null}
      <ClearFilters show={!!(search || person)} onClick={() => { setSearch(""); setPerson(""); }} />
    </PageToolbar>
    <DataTable<UpsellRow> columns={columns} dataSource={shown} empty={t("empty")} />
  </Page>;
}
