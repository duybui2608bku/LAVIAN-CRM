"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, type TableProps } from "antd";
import {
  ArrowLeftRight, Calculator, CalendarDays, CalendarPlus, CircleCheck, CircleX, MessageCircleMore, NotebookText, PanelRightOpen, PiggyBank, ReceiptText, Rows3,
  HandCoins, ShoppingBag, ShoppingCart, UserCheck, Wallet,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import dayjs from "dayjs";
import { addAppointmentNote, deleteAppointmentNote, patchAppointment } from "@/app/(app)/appointments/actions";
import { createCard } from "@/app/(app)/cards/actions";
import { CardDrawer, DueText, toursOfCard, type CardMe } from "@/components/cards/card-drawer";
import { CardItemsDrawer } from "@/components/cards/card-items-drawer";
import { runAction } from "@/components/tour/tour-drawer";
import { APPOINTMENT_DRAWER_WIDTH, AppointmentDrawer } from "@/components/appointments/appointment-drawer";
import { MessagesModal } from "@/components/appointments/messages-modal";
import { AppointmentBoard } from "@/components/appointments/appointment-board";
import { useIsMobile, useIsTouch } from "@/hooks/use-is-mobile";
import { DataTable } from "@/components/common/data-table";
import { NamePhone } from "@/components/common/name-phone";
import { DateRangePicker } from "@/components/common/date-picker";
import { NoteCell, NotesDrawer } from "@/components/common/notes";
import { useCan, useCurrentUserId } from "@/components/common/permissions";
import { CustomerNotesDrawer, SourceCell } from "@/components/customers/customer-cells";
import { CreateAppointmentDrawer } from "@/components/appointments/create-appointment-drawer";
import { BookingStatusTag, CustomerDot, useSalesNotes, VisitStatusTag } from "@/components/appointments/status-tags";
import { useCustomer360 } from "@/components/customers/customer-360/customer-360-modal";
import { useSheetData } from "@/components/common/sheet-data";
import { staffName, type StaffRef } from "@/components/common/user-avatar";
import { DASH } from "@/components/common/cells";
import { ClearableSelect } from "@/components/common/clearable-select";
import { ClearFilters, SearchInput } from "@/components/common/filter-controls";
import { FilterTabs } from "@/components/common/filter-tabs";
import { useMoney } from "@/hooks/use-money";
import { Page, PageHeader, PageToolbar } from "@/components/layout/page";
import { depositStats, matchesVisitStatus, newCustomerAppointmentIds, statsByCustomerType } from "@/lib/appointments";
import { canSellAt, confirmStatus, isArrived } from "@/lib/kpi";
import { cardMoney, isSoldCard, upsaleItems } from "@/lib/cards";
import { cashOf, sumCash, type Deposit } from "@/lib/cash";
import { StatCard, StatRow } from "@/components/common/stat-card";
import { FitMoney } from "@/components/common/fit-money";
import { DeltaHint } from "@/components/reports/delta-hint";
import { previousRange } from "@/lib/reports";
import { matchesNameOrPhone } from "@/lib/customers";
import { formatISODate } from "@/lib/date";
import { withoutSheetNotes } from "@/lib/sheet-data";
import { toast } from "@/lib/toast";
import {
  BOOKING_STATUSES,
  SHOWN_VISIT_STATUSES,
  type Appointment,
  type AppointmentCustomer,
  type AppointmentPatch,
  type AppointmentStaff,
  type VisitStatus,
} from "@/types/appointment";
import type { Service } from "@/types/service";
import { useServiceGroups } from "@/components/common/service-groups";
import type { TreatmentCard } from "@/types/card";
import type { Tour } from "@/types/tour";

// Thứ tự nhóm khi "Nhóm theo xác nhận": Confirmed trước, còn lại giữ thứ tự gốc.
const GROUP_ORDER = ["confirmed", ...BOOKING_STATUSES.filter((s) => s !== "confirmed")] as const;

/** Hàng chẵn nền xám nhẹ (`.table-striped` ở globals.css). */
const stripe = (_: unknown, index: number) => (index % 2 ? "group row-alt" : "group");

export function AppointmentsManager({ appointments, customers, staff, services, initialCustomer, visitChoices, cards, cardTours, cardMe, deposits }: {
  appointments: Appointment[];
  customers: AppointmentCustomer[];
  staff: AppointmentStaff[];
  services: Service[];
  initialCustomer: string;
  /** Status được chọn: Sales/admin mọi trạng thái, Master chỉ Đã thực hiện (rỗng = không đổi được). */
  visitChoices: VisitStatus[];
  cards: TreatmentCard[]; // thẻ liệu trình (Tài chính + cột Thẻ)
  cardTours: Tour[];
  cardMe: CardMe;
  /** Sổ cọc của mọi khách, cho ô Thực thu; null = chưa chạy migration. */
  deposits: (Deposit & { customer: { full_name: string; phone: string | null } })[] | null;
}) {
  const t = useTranslations("appointments");
  const tc = useTranslations("cards");
  const locale = useLocale();
  const fmtMoney = useMoney();
  const groups = useServiceGroups();
  const can = useCan();
  const canEdit = can("appointments.edit");
  // Điện thoại: hàng đợi thẻ thay bảng; tablet vẫn dùng bảng.
  // Mặc định lịch Hôm nay (trừ khi mở theo 1 khách). Cảm ứng (Sales dùng tablet) / điện thoại: tự tải lại khi quay về.
  const touch = useIsTouch();
  const mobile = useIsMobile();
  const board = mobile;
  useRefreshOnReturn(touch || mobile);
  const [search, setSearch] = useState("");
  const [dates, setDates] = useState(() => {
    const today = dayjs().format("YYYY-MM-DD");
    return !initialCustomer ? { from: today, to: today } : { from: "", to: "" };
  });
  const [customerFilter, setCustomerFilter] = useState(initialCustomer);
  const [visit, setVisit] = useState("");
  const [booking, setBooking] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [chatFor, setChatFor] = useState<AppointmentCustomer | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notesOpen, setNotesOpen] = useState<{ id: string; field: AppointmentNoteField } | null>(null);
  const [teleNotesFor, setTeleNotesFor] = useState<AppointmentCustomer | null>(null);
  const [grouped, setGrouped] = useState(false);
  const [sellFor, setSellFor] = useState<Appointment | null>(null); // lịch đang bán thẻ (giỏ hàng)
  const [sellPatch, setSellPatch] = useState<AppointmentPatch>({}); // thay đổi chưa lưu ở drawer lịch hẹn khi bấm Bán thẻ
  const [cardId, setCardId] = useState<string | null>(null);
  const [sheetCard, setSheetCard] = useState<TreatmentCard | null>(null); // thẻ sheet mở từ cảnh báo trùng (có thể không nằm trong `cards`)
  const rows = appointments;
  const salesNotes = useSalesNotes();

  // Lọc theo ngày hẹn (giờ máy); chỉ chọn "từ" = đúng 1 ngày.
  const dayIn = (row: Appointment, r: { from: string; to: string }) => {
    const day = formatISODate(new Date(row.scheduled_at));
    return !r.from || (day >= r.from && day <= (r.to || r.from));
  };
  const statusOptions = BOOKING_STATUSES.map((value) => ({ value, label: t(`bookingStatus.${value}`) }));
  const visitOptions = SHOWN_VISIT_STATUSES.map((value) => ({ value, label: t(`visitStatus.${value}`) }));
  const customerMap = useMemo(() => new Map(customers.map((customer) => [customer.id, customer])), [customers]);
  // Tính trên mọi lịch (không theo bộ lọc) — lọc ngày không làm khách cũ thành khách mới.
  const newIds = useMemo(() => newCustomerAppointmentIds(rows), [rows]);
  // Thẻ đang hiệu lực theo lịch bán; cọc chưa trừ vào thẻ nào của khách (thẻ mới sẽ trừ phần này).
  const { cardByAppointment, depositUsed } = useMemo(() => {
    const cardByAppointment = new Map<string, TreatmentCard>();
    const depositUsed = new Map<string, number>();
    for (const c of cards) {
      if (c.cancelled_at) continue;
      if (c.appointment_id) cardByAppointment.set(c.appointment_id, c);
      depositUsed.set(c.customer_id, (depositUsed.get(c.customer_id) ?? 0) + c.deposit_used);
    }
    return { cardByAppointment, depositUsed };
  }, [cards]);
  // Lọc mọi điều kiện trừ Trạng thái → đếm số lịch từng trạng thái cho chip lọc (cảm ứng).
  const matches = (row: Appointment) => {
    const customer = customerMap.get(row.customer_id);
    return customer && (!customerFilter || row.customer_id === customerFilter)
      && (!booking || confirmStatus(row) === booking)
      // Tìm tên / SĐT / mã thẻ ở cột Thẻ liệu trình (gõ cả mã "CB0157" hoặc chỉ số "0157").
      && (matchesNameOrPhone(customer.full_name, customer.phone, search)
        || !!cardByAppointment.get(row.id)?.code.toLowerCase().includes(search.trim().toLowerCase()));
  };
  const beforeVisit = rows.filter((row) => dayIn(row, dates) && matches(row));
  const filtered = beforeVisit.filter((row) => !visit || matchesVisitStatus(row, visit));
  // Hàng đợi 1 ngày: theo giờ hẹn tăng dần (khách sắp tới lên đầu).
  const singleDay = !!dates.from && (!dates.to || dates.to === dates.from);
  const queue = board && singleDay ? [...filtered].sort((a, b) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at)) : filtered;
  const depositLeft = (customerId: string) =>
    Math.max((customerMap.get(customerId)?.deposit_amount ?? 0) - (depositUsed.get(customerId) ?? 0), 0);
  const openCard = cardId ? cards.find((c) => c.id === cardId) ?? (sheetCard?.id === cardId ? sheetCard : undefined) : undefined;
  const moneyOf = (row: Appointment) => {
    const card = cardByAppointment.get(row.id);
    return card && isSoldCard(card) ? { ...cardMoney(card), upsale: upsaleItems(card).reduce((s, i) => s + i.price, 0) } : null;
  };
  const { all, fresh, old } = statsByCustomerType(filtered, newIds, moneyOf);
  // So với kỳ liền trước cùng số ngày, cùng các bộ lọc khác; đang xem tất cả ngày hoặc kỳ trước không có lịch → không so.
  const prevDates = dates.from ? previousRange(dates.from, dates.to || dates.from) : null;
  const prevRows = prevDates ? rows.filter((row) => dayIn(row, prevDates) && (!visit || matchesVisitStatus(row, visit)) && matches(row)) : [];
  const prev = prevRows.length ? statsByCustomerType(prevRows, newIds, moneyOf) : undefined;
  // Thực thu: tiền nhận trong kỳ, theo ngày, khách và ô tìm kiếm. Không theo Trạng thái / Xác nhận lịch: cọc, tiền trả nợ không thuộc lịch nào.
  const cash = useMemo(() => {
    const names = new Map<string, { full_name: string; phone: string | null }>();
    for (const c of cards) if (c.customer) names.set(c.customer_id, c.customer);
    for (const d of deposits ?? []) names.set(d.customer_id, d.customer);
    return cashOf(cards, deposits).map((e) => ({ ...e, customer: names.get(e.customer_id) }));
  }, [cards, deposits]);
  const cashShown = cash.filter((e) => (!customerFilter || e.customer_id === customerFilter)
    && (matchesNameOrPhone(e.customer?.full_name ?? "", e.customer?.phone ?? "", search)
      || !!e.card?.code.toLowerCase().includes(search.trim().toLowerCase())));
  const received = sumCash(cashShown, dates.from, dates.to || dates.from);
  const receivedBefore = prevDates ? sumCash(cashShown, prevDates.from, prevDates.to) : undefined;
  const depositors = depositStats(filtered.filter((row) => newIds.has(row.id)), (id) => customerMap.get(id)?.deposit_amount);
  type StatKey = "bill" | "paid" | "avgOrder" | "total" | "arrived" | "purchases" | "cancelled" | "rescheduled";
  const delta = (group: "all" | "fresh", key: StatKey, lowerIsBetter?: boolean, note?: React.ReactNode) =>
    (prev || note) && <DeltaHint lowerIsBetter={lowerIsBetter} note={note} cur={(group === "all" ? all : fresh)[key] ?? undefined} prev={prev?.[group][key] ?? undefined} />;
  /** Số phụ nằm bên phải, cùng dòng với mức tăng giảm. */
  const side = (label: string, value: string) => <span className="ms-auto font-medium tabular-nums">{label}: {value}</span>;
  /** Nhãn ô chỉ đếm khách mới: rê chuột thấy chú thích. */
  const newOnly = (label: string) => <span title={t("statNewOnly")}>{label}</span>;
  // Popup 360°: Trước/Tiếp theo khách của bảng đang lọc; "Chuyển sang nhập liệu" → Drawer lịch gần nhất của khách.
  const sheet = useSheetData();
  const c360 = useCustomer360({
    ids: queue.map((row) => row.customer_id), staff,
    onEdit: (_, appointmentId) => setEditingId(appointmentId),
  });
  const editing = editingId ? rows.find((row) => row.id === editingId) ?? null : null;
  const editingCard = editing ? cardByAppointment.get(editing.id) : undefined;
  const notesFor = notesOpen ? rows.find((row) => row.id === notesOpen.id) ?? null : null;
  const resetPage = () => setPage(1);
  const clearFilters = () => { setDates({ from: "", to: "" }); setCustomerFilter(""); setSearch(""); setVisit(""); setBooking(""); setPage(1); };
  // Lọc nhanh 1 ngày: 0 = hôm nay, 1 = ngày mai.
  const dayOf = (offset: number) => dayjs().add(offset, "day").format("YYYY-MM-DD");
  const pickDay = (offset: number) => {
    const d = dayOf(offset);
    setDates({ from: d, to: d }); resetPage();
  };
  // Mục sáng lên khi đang lọc đúng ngày đó; khoảng ngày tự chọn = không mục nào sáng.
  const day = !dates.from ? "all" : !singleDay ? null : dates.from === dayOf(0) ? "today" : dates.from === dayOf(1) ? "tomorrow" : null;
  const setDay = (v: "today" | "tomorrow" | "all") => {
    if (v !== "all") return pickDay(v === "today" ? 0 : 1);
    setDates({ from: "", to: "" }); resetPage();
  };
  const columns: TableProps<Appointment>["columns"] = [
    // Giờ to ở trên, ngày nhỏ bên dưới — giống cột lịch ở Booking management.
    { title: t("date"), width: 130, fixed: "left", sorter: (a, b) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at),
      render: (_, row) => <div className="leading-tight tabular-nums">
        <div className="font-medium">{dayjs(row.scheduled_at).format("HH:mm")}</div>
        <div className="mt-0.5 text-xs text-muted-foreground">{dayjs(row.scheduled_at).format("DD/MM/YYYY")}</div>
      </div> },
    // Tên (bấm mở popup hồ sơ 360°; chấm trước tên: xanh = khách mới, cam = khách cũ) + SĐT · nhóm DV + icon mở drawer sửa lịch (hiện khi hover dòng).
    { title: t("name"), width: 240, fixed: "left", render: (_, row) => {
      const customer = customerMap.get(row.customer_id);
      const cats = groups.label(row.service_categories);
      const teleNotes = withoutSheetNotes(customer?.notes, sheet.show); // tắt sheet cũ → bỏ ghi chú "[Sheet]" (drawer vẫn đủ)
      return <div className="flex items-center justify-between gap-1">
        <div className="min-w-0 flex-1">
        <NamePhone phone={customer?.phone} title={customer?.full_name}
          name={<span className="flex items-center gap-1.5"><CustomerDot isNew={newIds.has(row.id)} /><button type="button" aria-label={t("openProfile")} title={t("openProfile")} onClick={() => c360.open(row.customer_id)}
            className="min-w-0 truncate font-medium hover:text-primary hover:underline">{customer?.full_name}</button></span>}
          extra={cats ? <>{" · "}{cats}</> : null} />
        {/* Note Telesales (ghi chú gần nhất của khách, customers.notes) — dưới dòng SĐT, bấm mở drawer ghi chú khách. */}
        {customer && teleNotes.length ? <button type="button" onClick={() => setTeleNotesFor(customer)}
          title={teleNotes.map((n) => n.text).join("\n\n")} aria-label={t("teleNote")}
          className="mt-0.5 block max-w-full cursor-pointer truncate text-left text-xs text-muted-foreground hover:text-primary">
          {teleNotes.at(-1)!.text}{teleNotes.length > 1 && ` (+${teleNotes.length - 1})`}
        </button> : null}
        {/* Ghi chú lịch hẹn (timeline notes) — dưới dòng SĐT: ghi chú mới nhất cắt "…", bấm mở drawer ghi chú. */}
        {row.notes.length > 0 && <button type="button" onClick={() => setNotesOpen({ id: row.id, field: "notes" })}
          title={row.notes.map((n) => n.text).join("\n\n")}
          className="mt-0.5 block max-w-full cursor-pointer truncate text-left text-xs text-muted-foreground hover:text-primary">
          {row.notes.at(-1)!.text}{row.notes.length > 1 && ` (+${row.notes.length - 1})`}
        </button>}
        </div>
        {/* Icon mở drawer Sửa lịch hẹn — hover dòng mới hiện (cảm ứng: luôn hiện); cột rộng cố định → icon thẳng hàng. */}
        {customer && <Button type="text" size="small" aria-label={t("openEdit")} title={t("openEdit")}
          icon={<PanelRightOpen className="size-4" />} onClick={() => setEditingId(row.id)}
          className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100" />}
      </div>;
    } },
    // Nguồn: icon + số WA nhận tin / username IG — giống Booking management & Khách hàng.
    { title: t("source"), width: 150, render: (_, row) => {
      const c = customerMap.get(row.customer_id);
      return c ? <SourceCell customer={c} /> : null;
    } },
    // Thay cột Số WA: icon mở modal 30 tin SMAX gần nhất (khách chưa có hội thoại → "—").
    { title: t("messages"), width: 100, align: "center", render: (_, row) => {
      const customer = customerMap.get(row.customer_id);
      return customer?.thread_link
        ? <Button type="text" size="small" aria-label={t("viewMessages")} title={t("viewMessages")}
          icon={<MessageCircleMore className="size-4" />} onClick={() => setChatFor(customer)} />
        : DASH;
    } },
    // Chỉ xem — Xác nhận lịch / Status / Nhân sự sửa trong drawer.
    { title: t("bookingConfirm"), width: 160, render: (_, row) => <BookingStatusTag status={confirmStatus(row)} /> },
    // Status 5 bước (thay Clinic confirmation); Đã đến / Đang thực hiện / Đã thực hiện = khách đã đến (DB tự tính checked_in).
    { title: t("confirmation"), width: 170, render: (_, row) => <VisitStatusTag appointment={row} /> },
    // Cột Nhóm dịch vụ đã gộp vào ô Khách hàng (sau SĐT).
    // Thẻ liệu trình: có thẻ → chỉ mã thẻ (bấm mở thẻ xem chi tiết); khách đã đến chưa có thẻ → giỏ hàng bán thẻ.
    { title: tc("column"), width: 140, render: (_, row) => {
      const card = cardByAppointment.get(row.id);
      if (card) return <button type="button" onClick={() => setCardId(card.id)}
        className="cursor-pointer font-medium text-primary hover:underline">{card.code}</button>;
      if (!cardMe.canEdit) return DASH;
      const canSell = canSellAt(row.visit_status);
      return <Button type="text" aria-label={t("sellCard")} title={t(canSell ? "sellCard" : isArrived(row.visit_status) ? "sellCardNoPurchase" : "sellCardNeedsArrival")} disabled={!canSell}
        icon={<ShoppingCart className="size-4" />} onClick={() => setSellFor(row)} />;
    } },
    // Tài chính (từ thẻ): Giá trị thẻ / Đã thu / Công nợ (hết nợ thì ẩn dòng); chưa có thẻ → cọc chưa trừ của khách.
    { title: t("finance"), width: 230, render: (_, row) => {
      const card = cardByAppointment.get(row.id);
      const line = (label: string, value: React.ReactNode) => <>
        <span className="text-muted-foreground">{label}</span><span className="text-right">{value}</span>
      </>;
      if (!card) return <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 tabular-nums">
        {line(t("deposit"), fmtMoney(depositLeft(row.customer_id)))}
      </div>;
      const m = cardMoney(card);
      return <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 tabular-nums">
        {line(t("cardValue"), fmtMoney(m.value))}
        {line(t("paidTotal"), <span className="text-success">{fmtMoney(m.collected)}</span>)}
        {m.due ? line(t("due"), <DueText due={m.due} />) : null}
      </div>;
    } },
    // Nhân sự: Telesales, Sales xếp dọc bên trái, Master ngay bên phải, ngang hàng người đầu tiên (cột trái rộng cố định: các dòng thẳng hàng mà không cách xa khi bảng giãn);
    // người chưa gán thì bỏ qua, hover thấy vai trò. Chỉ xem — đổi Sales / Master trong drawer.
    { title: t("staffColumn"), width: 220, render: (_, row) => {
      if (!row.staff_id && !row.sales_id && !row.technician_id) return DASH;
      const person = (role: "staff" | "sales" | "master", id: string | null) =>
        id ? <span title={t(role)} className="flex min-w-0">{staffName(staff, id)}</span> : null;
      return <div className="grid grid-cols-[7rem_minmax(0,1fr)] items-start gap-x-2">
        <div className="flex min-w-0 flex-col gap-1">{person("staff", row.staff_id)}{person("sales", row.sales_id)}</div>
        {person("master", row.technician_id)}
      </div>;
    } },
    // Cột Người tạo tạm ẩn — created_by vẫn ghi trong DB, không tải (hiện lại cột thì thêm vào select của trang).
    // Note Sales: ghi chú gần nhất, tính cả lý do "Đã đến không mua"; bấm mở drawer Ghi chú Sales.
    { title: t("salesNotesColumn"), width: 300, render: (_, row) =>
      <NoteCell notes={salesNotes(row)} staff={staff}
        label={t("salesNotesColumn")} emptyText={canEdit ? `+ ${t("addNote")}` : "—"} onOpen={() => setNotesOpen({ id: row.id, field: "sales_notes" })} /> },
  ];

  return <Page>
    <PageHeader title={t("title")} />
    {/* Số liệu theo bộ lọc đang áp (thứ tự khối: Thẻ số liệu → Thanh lọc, như Booking management). */}
    {/* Hàng 1: tiền + ô Khách cũ. Hàng 2: chỉ khách mới. */}
    <StatRow cols={6}>
      <StatCard label={t("statBill")} value={<FitMoney value={all.bill} />} icon={ReceiptText} hint={delta("all", "bill", false, side(t("statUpsales"), fmtMoney(all.upsale)))} />
      <StatCard label={t("statPaid")} value={<FitMoney value={all.paid} />} icon={Wallet} iconTone="success" hint={delta("all", "paid")} />
      {/* Không so kỳ trước: thẻ kỳ trước đã có thêm thời gian để trả. */}
      <StatCard label={t("statDue")} value={<FitMoney value={all.due} />} icon={NotebookText} iconTone="warning" />
      <StatCard label={t("statAvgOrder")} value={all.avgOrder == null ? "—" : <FitMoney value={all.avgOrder} />} icon={Calculator} hint={delta("all", "avgOrder")} />
      <StatCard label={t("statCollected")} value={<FitMoney value={received} />} icon={HandCoins} iconTone="success" hint={<DeltaHint cur={received} prev={receivedBefore} />} />
      {/* Màu cam như chấm khách cũ ở cột tên. */}
      <StatCard label={<span title={t("oldCustomer")}>{t("statOld")}</span>} value={<FitMoney value={old.bill} />} icon={UserCheck} iconTone="warning" tone="warning"
        hint={<span className="font-medium tabular-nums">{t("statOldBooked")}: {old.total.toLocaleString(locale)}<span className="mx-1.5 text-border">|</span>{t("statOldArrived")}: {old.arrived.toLocaleString(locale)}</span>} />
      <StatCard label={newOnly(t("statNewBooked"))} value={fresh.total.toLocaleString(locale)} icon={CalendarDays} hint={delta("fresh", "total")} />
      <StatCard label={newOnly(t("statArrived"))} value={fresh.arrived.toLocaleString(locale)} icon={CircleCheck} iconTone="success"
        hint={delta("fresh", "arrived", false, side(t("statWaiting"), fresh.waiting.toLocaleString(locale)))} />
      <StatCard label={newOnly(t("statPurchases"))} value={fresh.purchases.toLocaleString(locale)} icon={ShoppingBag} iconTone="success" hint={delta("fresh", "purchases")} />
      <StatCard label={newOnly(t("statCancelled"))} value={fresh.cancelled.toLocaleString(locale)} icon={CircleX} iconTone="destructive" hint={delta("fresh", "cancelled", true)} />
      <StatCard label={newOnly(t("statRescheduled"))} value={fresh.rescheduled.toLocaleString(locale)} icon={ArrowLeftRight} iconTone="warning" hint={delta("fresh", "rescheduled", true)} />
      <StatCard label={newOnly(t("statDepositors"))} value={depositors.customers.toLocaleString(locale)} icon={PiggyBank} iconTone="success"
        hint={<span className="font-medium tabular-nums">{t("statDepositAmount")}: {fmtMoney(depositors.amount)}</span>} />
    </StatRow>
    <FilterTabs value={day} onChange={setDay} ariaLabel={t("date")}
      items={[{ value: "today", label: t("today") }, { value: "tomorrow", label: t("tomorrow") }, { value: "all", label: t("allDates") }]} />
    <PageToolbar>
      {canEdit && <Button type="primary" icon={<CalendarPlus className="size-4" />}
        onClick={() => setCreating(true)}>{t("create")}</Button>}
      <DateRangePicker from={dates.from} to={dates.to} onChange={(r) => { setDates(r); resetPage(); }} placeholder={t("allDates")} />
      <SearchInput value={search} placeholder={t("search")} onChange={(v) => { setSearch(v); resetPage(); }} />
      {board ? null : <ClearableSelect value={visit} ariaLabel={t("confirmation")} placeholder={t("allArrivals")}
        options={visitOptions} onChange={(v) => { setVisit(v); resetPage(); }} />}
      <ClearableSelect value={booking} ariaLabel={t("bookingConfirm")} placeholder={t("allBookingConfirms")}
        options={statusOptions} onChange={(v) => { setBooking(v); resetPage(); }} />
      {board ? null : <Button aria-pressed={grouped} type={grouped ? "primary" : "default"} ghost={grouped}
        icon={<Rows3 className="size-4" />} onClick={() => setGrouped(!grouped)}>{t("groupByConfirm")}</Button>}
      {customerFilter ? <Button onClick={() => { setCustomerFilter(""); resetPage(); }}>{t("allCustomers")}</Button> : null}
      <ClearFilters show={!!(search || dates.from || visit || booking || customerFilter)} onClick={clearFilters} />
    </PageToolbar>
    {/* Điện thoại: lọc Trạng thái có số đếm (chạm 1 lần) thay ô chọn. */}
    {board ? <FilterTabs value={visit} ariaLabel={t("confirmation")} onChange={(v) => { setVisit(v); resetPage(); }}
      items={[{ value: "", label: t("all"), count: beforeVisit.length },
        ...SHOWN_VISIT_STATUSES.map((s) => ({ value: s as string, label: t(`visitStatus.${s}`), count: beforeVisit.filter((r) => matchesVisitStatus(r, s)).length }))]
        .filter((c) => !c.value || c.count || c.value === visit)} /> : null}
    {board ? <AppointmentBoard rows={queue} customerMap={customerMap} staff={staff} newIds={newIds}
      cardByAppointment={cardByAppointment} depositLeft={depositLeft} canEdit={canEdit} canSell={cardMe.canEdit}
      empty={t("empty")} page={page} onPageChange={setPage} onProfile={c360.open} onEdit={setEditingId}
      onSell={setSellFor} onCard={setCardId} onSalesNotes={(id) => setNotesOpen({ id, field: "sales_notes" })}
      onTeleNotes={setTeleNotesFor} onChat={setChatFor} />
    /* Nhóm theo Xác nhận lịch: mỗi nhóm 1 bảng (phân trang riêng), nhóm trống ẩn; Confirmed lên đầu. */
    : grouped && filtered.length ? GROUP_ORDER.map((s) => {
      const items = filtered.filter((row) => confirmStatus(row) === s);
      return items.length ? <section key={s} className="flex flex-col gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          {t(`bookingStatus.${s}`)}
          <span className="font-normal text-muted-foreground">{t("count", { count: items.length })}</span>
        </h3>
        <DataTable columns={columns} dataSource={items} scroll={{ x: 1910 }} pageSize={30} className="table-striped" rowClassName={stripe} onChange={c360.onTableChange} />
      </section> : null;
    }) : <DataTable columns={columns} dataSource={filtered} scroll={{ x: 1910 }} empty={t("empty")}
      page={page} onPageChange={setPage} pageSize={30} className="table-striped" rowClassName={stripe} onChange={c360.onTableChange} />}
    <CreateAppointmentDrawer open={creating} onClose={() => setCreating(false)} initialCustomer={customerFilter}
      customers={customers} staff={staff}
      onCreated={() => { setCreating(false); clearFilters(); }} />
    <MessagesModal customer={chatFor} onClose={() => setChatFor(null)} />
    <AppointmentDrawer appointment={editing} customer={editing ? customerMap.get(editing.customer_id) : undefined}
      staff={staff} canEdit={canEdit} visitChoices={visitChoices}
      card={editingCard} cardTours={editingCard ? toursOfCard(editingCard, cardTours) : []} services={services}
      deposit={editing ? depositLeft(editing.customer_id) : 0} cardMe={cardMe}
      onSellCard={cardMe.canEdit && editing ? (patch) => { setSellPatch(patch); setSellFor(editing); } : undefined}
      onClose={() => setEditingId(null)} />
    <AppointmentNotesDrawer appointment={notesFor} field={notesOpen?.field ?? "notes"} staff={staff} canEdit={canEdit}
      onClose={() => setNotesOpen(null)} />
    <CustomerNotesDrawer customer={teleNotesFor} staff={staff} onClose={() => setTeleNotesFor(null)} />
    {/* Bán thẻ liệu trình: chọn dịch vụ → thẻ mới trừ cọc chưa dùng của khách. */}
    <CardItemsDrawer open={sellFor !== null} services={services}
      submitText={tc("confirmSell")} deposit={sellFor ? depositLeft(sellFor.customer_id) : 0} voucherFor={sellFor?.customer_id}
      onClose={() => { setSellFor(null); setSellPatch({}); }} previewRoadmap
      onOpenCard={(card) => { setEditingId(null); setSheetCard(card); setCardId(card.id); }}
      // Bán từ drawer lịch hẹn → mở sát bên trái drawer đó (như Thêm dịch vụ cạnh thẻ); bán từ giỏ hàng trên bảng → mở thường.
      beside={editing && sellFor?.id === editing.id ? APPOINTMENT_DRAWER_WIDTH : undefined}
      onSubmit={async (items, note, plan, sendMeta, voucher) => {
        if (!sellFor) return false;
        // RPC chỉ bán thẻ khi lịch ĐÃ LƯU trạng thái đến → lưu thay đổi của drawer lịch hẹn trước (im lặng, lỗi mới báo).
        if (Object.keys(sellPatch).length) {
          const saved = await patchAppointment(sellFor.id, sellPatch).catch(() => ({ error: t("saveError") }));
          if (saved.error) { toast.error(saved.error); return false; }
          setSellPatch({});
        }
        return runAction(createCard({ customer_id: sellFor.customer_id, appointment_id: sellFor.id, items, note, plan, send_meta: sendMeta, voucher }),
          tc("created"), tc("saveError"));
      }} />
    {openCard ? <CardDrawer key={openCard.id} card={openCard} tours={toursOfCard(openCard, cardTours)} services={services}
      staff={staff} me={cardMe} onOpenCustomer={c360.open} onClose={() => setCardId(null)} /> : null}
    {c360.modal}
  </Page>;
}

export type AppointmentNoteField = "notes" | "sales_notes";

/**
 * Ghi chú timeline của 1 lịch: notes (ghi chú lịch hẹn / Telesales) hoặc sales_notes (ghi chú Sales).
 * Người có quyền sửa lịch thêm được; người ghi xoá được ghi chú của mình. Dùng ở Sales + Booking Management.
 */
export function AppointmentNotesDrawer({ appointment, field, staff, canEdit, onClose }: {
  appointment: Appointment | null;
  field: AppointmentNoteField;
  staff: StaffRef[];
  canEdit: boolean;
  onClose: () => void;
}) {
  const me = useCurrentUserId();
  const salesNotes = useSalesNotes();
  const a = appointment;
  return <NotesDrawer open={a !== null} staff={staff} notes={!a ? [] : field === "sales_notes" ? salesNotes(a) : a.notes}
    onAdd={canEdit && a ? (input) => addAppointmentNote(a.id, field, input) : undefined}
    canDelete={(n) => canEdit && !!n.id && n.by_id === me}
    onDelete={(n) => a && n.id ? deleteAppointmentNote(a.id, field, n.id) : Promise.resolve({})}
    onClose={onClose} />;
}

/**
 * Tablet để mở cả ngày (PWA): quay lại app sau ≥ 60s thì tải lại dữ liệu server — lịch mới Telesales vừa thêm, khách đã đổi trạng thái.
 * Ngoại lệ có chủ đích của quy tắc "chỉ refresh ở nút Tải lại": không gắn với action nào.
 */
function useRefreshOnReturn(enabled: boolean) {
  const router = useRouter();
  const last = useRef(0);
  useEffect(() => {
    if (!enabled) return;
    last.current = Date.now();
    const onShow = () => {
      if (document.visibilityState !== "visible" || Date.now() - last.current < 60_000) return;
      last.current = Date.now();
      router.refresh();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [enabled, router]);
}
