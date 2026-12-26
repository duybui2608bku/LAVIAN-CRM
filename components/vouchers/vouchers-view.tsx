"use client";

import { useState } from "react";
import type { TableProps } from "antd";
import { HandCoins, TicketCheck, TicketPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { DASH, DateTimeCell, StatusTag } from "@/components/common/cells";
import { ClearableSelect } from "@/components/common/clearable-select";
import { DataTable } from "@/components/common/data-table";
import { DateRangePicker } from "@/components/common/date-picker";
import { ClearFilters, SearchInput } from "@/components/common/filter-controls";
import { NamePhone } from "@/components/common/name-phone";
import { StatCard } from "@/components/common/stat-card";
import { staffName, type StaffRef } from "@/components/common/user-avatar";
import { Page, PageToolbar } from "@/components/layout/page";
import { voucherAmount } from "@/lib/cards";
import { useMoney } from "@/hooks/use-money";
import { matchesNameOrPhone } from "@/lib/customers";
import { useRangeNav } from "@/hooks/use-range-nav";
import type { DateRange } from "@/lib/date-presets";

/** 1 dòng view `voucher_log`: voucher + thẻ đã dùng (thẻ chưa huỷ, không có thì thẻ huỷ gần nhất). */
export type VoucherLogRow = {
  id: string;
  code: string;
  kind: "telesales" | "sales";
  issued_on: string;
  created_at: string;
  created_by: string | null;
  customer_id: string;
  customer_name: string | null;
  customer_phone: string | null;
  card_id: string | null;
  card_code: string | null;
  used_at: string | null;
  used_by: string | null;
  voucher_amount: number | null;
  card_cancelled_at: string | null;
};

type Status = "unused" | "used" | "cancelled";
const statusOf = (r: VoucherLogRow): Status => (!r.card_id ? "unused" : r.card_cancelled_at ? "cancelled" : "used");
const STATUS_COLOR: Record<Status, string> = { unused: "blue", used: "green", cancelled: "red" };

/** Log voucher cho admin: ai tạo, lúc nào, cho khách nào; đã dùng ở thẻ nào, ai bán, lúc nào. */
export function VouchersView({ range, rows, staff }: { range: DateRange; rows: VoucherLogRow[]; staff: StaffRef[] }) {
  const fmtMoney = useMoney();
  const t = useTranslations("vouchers");
  const { range: shownRange, pending: loading, goRange } = useRangeNav("/vouchers", range);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("");
  const [status, setStatus] = useState("");

  const q = search.trim().toUpperCase();
  const shown = rows.filter((r) => (!kind || r.kind === kind) && (!status || statusOf(r) === status)
    && (r.code.includes(q) || matchesNameOrPhone(r.customer_name ?? "", r.customer_phone ?? "", search)));
  const used = shown.filter((r) => statusOf(r) === "used");

  const columns: TableProps<VoucherLogRow>["columns"] = [
    { title: t("createdAt"), width: 110, render: (_, r) => <DateTimeCell value={r.created_at} /> },
    { title: t("code"), width: 110, render: (_, r) => <span className="font-mono">{r.code}</span> },
    { title: t("customer"), render: (_, r) => <NamePhone name={r.customer_name ?? "—"} phone={r.customer_phone} /> },
    { title: t("kind"), width: 110, render: (_, r) => <StatusTag color={r.kind === "sales" ? "purple" : "cyan"} label={t(`kind_${r.kind}`)} /> },
    { title: t("createdBy"), width: 150, render: (_, r) => (r.created_by ? staffName(staff, r.created_by) : DASH) },
    // Đã dùng: số tiền đã giảm trên thẻ. Chưa dùng: giá trị nếu dùng hôm nay (500k trong ngày phát, sau đó 300k).
    { title: t("amount"), width: 120, align: "right", render: (_, r) => <span className="tabular-nums">
      {fmtMoney(r.card_id && !r.card_cancelled_at ? (r.voucher_amount ?? 0) : voucherAmount(r.issued_on))}</span> },
    { title: t("card"), width: 110, render: (_, r) => (r.card_code ? <span className="font-medium">{r.card_code}</span> : DASH) },
    { title: t("usedBy"), width: 150, render: (_, r) => (r.used_by ? staffName(staff, r.used_by) : DASH) },
    { title: t("usedAt"), width: 110, render: (_, r) => <DateTimeCell value={r.used_at} /> },
    { title: t("status"), width: 130, render: (_, r) => <StatusTag color={STATUS_COLOR[statusOf(r)]} label={t(`status_${statusOf(r)}`)} /> },
  ];

  return <Page>
    <div className={`fade-load grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 ${loading ? "is-loading" : ""}`}>
      <StatCard label={t("countCreated")} value={shown.length} icon={TicketPlus} />
      <StatCard label={t("countUsed")} value={used.length} icon={TicketCheck} iconTone="info" />
      <div className="col-span-2 sm:col-span-1">
        <StatCard label={t("totalDiscount")} value={fmtMoney(used.reduce((s, r) => s + (r.voucher_amount ?? 0), 0))}
          icon={HandCoins} iconTone="success" />
      </div>
    </div>
    <PageToolbar>
      <DateRangePicker from={shownRange.from} to={shownRange.to} allowClear={false}
        onChange={goRange} />
      <SearchInput value={search} placeholder={t("search")} onChange={setSearch} />
      <ClearableSelect value={kind} ariaLabel={t("kind")} placeholder={t("allKinds")} onChange={setKind}
        options={(["telesales", "sales"] as const).map((k) => ({ value: k, label: t(`kind_${k}`) }))} />
      <ClearableSelect value={status} ariaLabel={t("status")} placeholder={t("allStatus")} onChange={setStatus}
        options={(["unused", "used", "cancelled"] as const).map((s) => ({ value: s, label: t(`status_${s}`) }))} />
      <ClearFilters show={!!(search || kind || status)} onClick={() => { setSearch(""); setKind(""); setStatus(""); }} />
    </PageToolbar>
    <DataTable<VoucherLogRow> rowKey="id" columns={columns} dataSource={shown} loading={loading} empty={t("empty")} />
  </Page>;
}
