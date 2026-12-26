"use client";

import { useTransition } from "react";
import { Badge, Button, Empty, Pagination } from "antd";
import { CreditCard, HandCoins, MessageCircleMore, NotebookPen, PanelRightOpen, ShoppingCart, UserCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import dayjs from "dayjs";

import { patchAppointment } from "@/app/(app)/appointments/actions";
import { CustomerDot, NoPurchaseReasonText, useSalesNotes } from "@/components/appointments/status-tags";
import { DueText } from "@/components/cards/card-drawer";
import { runAction } from "@/components/tour/tour-drawer";
import { StatusTag } from "@/components/common/cells";
import { useCurrentUserId } from "@/components/common/permissions";
import type { StaffRef } from "@/components/common/user-avatar";
import { useServiceGroups } from "@/components/common/service-groups";
import { useSheetData } from "@/components/common/sheet-data";
import { cardMoney } from "@/lib/cards";
import { useMoney } from "@/hooks/use-money";
import { canSellAt, confirmStatus } from "@/lib/kpi";
import { withoutSheetNotes } from "@/lib/sheet-data";
import { cn } from "@/lib/utils";
import {
  BOOKING_STATUS_COLORS, VISIT_STATUS_COLORS, type Appointment, type AppointmentCustomer,
} from "@/types/appointment";
import type { TreatmentCard } from "@/types/card";
import { SALES_DEPARTMENTS } from "@/types/user";

const PAGE_SIZE = 30;

type BoardProps = {
  rows: Appointment[];
  customerMap: Map<string, AppointmentCustomer>;
  staff: StaffRef[];
  newIds: Set<string>;
  cardByAppointment: Map<string, TreatmentCard>;
  depositLeft: (customerId: string) => number;
  canEdit: boolean;
  canSell: boolean;
  empty: React.ReactNode;
  page: number;
  onPageChange: (page: number) => void;
  onProfile: (customerId: string) => void;
  onEdit: (appointmentId: string) => void;
  onSell: (row: Appointment) => void;
  onCard: (cardId: string) => void;
  onSalesNotes: (appointmentId: string) => void;
  onTeleNotes: (customer: AppointmentCustomer) => void;
  onChat: (customer: AppointmentCustomer) => void;
};

/**
 * Quản lý bán hàng trên thiết bị cảm ứng (Sales dùng tablet): hàng đợi thẻ thay cho bảng rộng ~2000px.
 * Mỗi thẻ 1 nút chính theo bước của khách (Khách đã đến → Bán thẻ → Thu tiền) + nút phụ ≥ 44px.
 */
export function AppointmentBoard({ rows, page, onPageChange, empty, ...props }: BoardProps) {
  const t = useTranslations("common");
  if (!rows.length) return <div className="surface py-10"><Empty description={empty} /></div>;
  const from = (page - 1) * PAGE_SIZE;
  return <div className="flex flex-col gap-3">
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
      {rows.slice(from, from + PAGE_SIZE).map((row) => <AppointmentCard key={row.id} row={row} {...props} />)}
    </div>
    {rows.length > PAGE_SIZE ? <div className="flex flex-col items-center gap-1">
      <Pagination simple current={page} pageSize={PAGE_SIZE} total={rows.length}
        onChange={(p) => { onPageChange(p); window.scrollTo({ top: 0 }); }} />
      <span className="text-xs text-muted-foreground">
        {t("pageInfo", { from: from + 1, to: Math.min(from + PAGE_SIZE, rows.length), total: rows.length })}
      </span>
    </div> : null}
  </div>;
}

function AppointmentCard({ row, customerMap, staff, newIds, cardByAppointment, depositLeft, canEdit, canSell,
  onProfile, onEdit, onSell, onCard, onSalesNotes, onTeleNotes, onChat }: Omit<BoardProps, "rows" | "page" | "onPageChange" | "empty"> & { row: Appointment }) {
  const t = useTranslations("appointments");
  const salesNotes = useSalesNotes();
  const fmtMoney = useMoney();
  const groups = useServiceGroups();
  const me = useCurrentUserId();
  const [pending, start] = useTransition();
  const sheet = useSheetData();
  const customer = customerMap.get(row.customer_id);
  if (!customer) return null;

  const at = dayjs(row.scheduled_at);
  const card = cardByAppointment.get(row.id);
  const money = card ? cardMoney(card) : null;
  const deposit = card ? 0 : depositLeft(row.customer_id);
  const cats = groups.label(row.service_categories);
  const teleNote = withoutSheetNotes(customer.notes, sheet.show).at(-1)?.text; // tắt sheet cũ → bỏ ghi chú "[Sheet]"
  const name = (id: string | null) => id ? staff.find((s) => s.id === id)?.user_name : undefined;
  const people = ([["staff", row.staff_id], ["sales", row.sales_id], ["master", row.technician_id]] as const)
    .flatMap(([role, id]) => { const n = name(id); return n ? [`${t(role)}: ${n}`] : []; });

  // Khách đến 1 chạm: giữ Sales đã gán, chưa có thì gán chính mình nếu mình là Sales; không xác định được → mở drawer (Sales bắt buộc).
  const meSales = staff.some((s) => s.id === me && SALES_DEPARTMENTS.includes(s.department ?? ""));
  const checkIn = () => {
    const sales_id = row.sales_id ?? (meSales ? me : null);
    if (!sales_id) return onEdit(row.id);
    start(async () => {
      await runAction(patchAppointment(row.id, { visit_status: "arrived", sales_id }), t("checkedIn"), t("saveError"));
    });
  };

  // Nút chính = bước tiếp theo của khách: đến → bán thẻ → thu tiền → xem thẻ; không có bước nào → mở chi tiết.
  const step = row.visit_status === "waiting" && canEdit ? "checkIn"
    : canSellAt(row.visit_status) && !card && canSell ? "sell"
      : card ? (money!.due > 0 ? "collect" : "card") : "details";
  const big = "h-11! min-w-0 flex-1";
  const primary = {
    checkIn: <Button type="primary" size="large" className={big} loading={pending} icon={<UserCheck className="size-5" />} onClick={checkIn}>{t("checkIn")}</Button>,
    sell: <Button type="primary" size="large" className={big} icon={<ShoppingCart className="size-5" />} onClick={() => onSell(row)}>{t("sellCard")}</Button>,
    collect: <Button type="primary" size="large" className={big} icon={<HandCoins className="size-5" />} onClick={() => card && onCard(card.id)}>{t("collect")}</Button>,
    card: <Button size="large" className={big} icon={<CreditCard className="size-5" />} onClick={() => card && onCard(card.id)}>{t("viewCard", { code: card?.code ?? "" })}</Button>,
    details: <Button size="large" className={big} icon={<PanelRightOpen className="size-5" />} onClick={() => onEdit(row.id)}>{t("details")}</Button>,
  }[step];
  const iconBtn = "size-11! shrink-0";

  return <article className={cn("surface flex flex-col gap-3 p-4", pending && "opacity-70")}>
    <header className="flex items-start gap-3">
      <div className="w-14 shrink-0 leading-tight tabular-nums">
        <div className="text-xl font-semibold">{at.format("HH:mm")}</div>
        {!at.isSame(dayjs(), "day") && <div className="mt-0.5 text-xs text-muted-foreground">{at.format("DD/MM")}</div>}
      </div>
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => onProfile(row.customer_id)} title={t("openProfile")}
          className="flex max-w-full items-center gap-2 text-left text-base font-semibold active:text-primary">
          <CustomerDot isNew={newIds.has(row.id)} />
          <span className="min-w-0 truncate">{customer.full_name}</span>
        </button>
        <p className="truncate text-sm text-muted-foreground">{[customer.phone, cats].filter(Boolean).join(" · ")}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <StatusTag color={VISIT_STATUS_COLORS[row.visit_status]} label={t(`visitStatus.${row.visit_status}`)} />
        {/* Trước khi khách đến, xác nhận lịch mới đáng xem. */}
        {row.visit_status === "waiting" && <StatusTag color={BOOKING_STATUS_COLORS[confirmStatus(row)]}
          label={t(`bookingStatus.${confirmStatus(row)}`)} />}
      </div>
    </header>

    <NoPurchaseReasonText appointment={row} className="text-sm" />

    {teleNote ? <button type="button" onClick={() => onTeleNotes(customer)} aria-label={t("teleNote")}
      className="-my-1 line-clamp-2 rounded-md bg-muted/60 px-3 py-2 text-left text-sm text-muted-foreground active:bg-muted">
      {teleNote}
    </button> : null}

    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
      <span className="min-w-0 text-muted-foreground">{people.join(" · ") || t("unassigned")}</span>
      {money ? <span className="flex items-center gap-2 tabular-nums">
        <span className="text-muted-foreground">{t("due")}</span><DueText due={money.due} />
      </span> : deposit > 0 ? <span className="flex items-center gap-2 tabular-nums">
        <span className="text-muted-foreground">{t("deposit")}</span>{fmtMoney(deposit)}
      </span> : null}
    </div>

    <footer className="flex items-center gap-2">
      {primary}
      <Badge count={salesNotes(row).length} size="small" offset={[-4, 4]}>
        <Button size="large" className={iconBtn} aria-label={t("salesNotesColumn")} title={t("salesNotesColumn")}
          icon={<NotebookPen className="size-5" />} onClick={() => onSalesNotes(row.id)} />
      </Badge>
      {customer.thread_link ? <Button size="large" className={iconBtn} aria-label={t("viewMessages")} title={t("viewMessages")}
        icon={<MessageCircleMore className="size-5" />} onClick={() => onChat(customer)} /> : null}
      {/* Nút chính đã là "Chi tiết" thì không lặp icon mở drawer. */}
      {step === "details" ? null : <Button size="large" className={iconBtn} aria-label={t("openEdit")} title={t("openEdit")}
        icon={<PanelRightOpen className="size-5" />} onClick={() => onEdit(row.id)} />}
    </footer>
  </article>;
}
