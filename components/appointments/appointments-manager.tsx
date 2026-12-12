"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Form, Input, Select, type TableProps } from "antd";
import {
  CalendarPlus, CalendarX2, CircleCheck, Clock, HandCoins, MessageCircleMore, ReceiptText, Rows3, ShoppingCart, PanelRightOpen, Users, Wallet,
} from "lucide-react";
import { useTranslations } from "next-intl";
import dayjs from "dayjs";
import { addAppointmentNote, createAppointment, deleteAppointmentNote, loadPickCustomers, patchAppointment, type PickCustomer } from "@/app/(app)/appointments/actions";
import { createCard } from "@/app/(app)/cards/actions";
import { CardDrawer, DueText, toursOfCard, type CardMe } from "@/components/cards/card-drawer";
import { CardItemsDrawer } from "@/components/cards/card-items-drawer";
import { runAction } from "@/components/tour/tour-drawer";
import { AppointmentDate, nowMinute } from "@/components/appointments/appointment-date";
import { APPOINTMENT_DRAWER_WIDTH, AppointmentDrawer } from "@/components/appointments/appointment-drawer";
import { MessagesModal } from "@/components/appointments/messages-modal";
import { AppointmentBoard } from "@/components/appointments/appointment-board";
import { useIsMobile, useIsTouch } from "@/hooks/use-is-mobile";
import { DataTable } from "@/components/common/data-table";
import { NamePhone } from "@/components/common/name-phone";
import { DateRangePicker } from "@/components/common/date-picker";
import { FormDrawer } from "@/components/common/form-drawer";
import { NoteCell, NoteTitleChips, NotesDrawer } from "@/components/common/notes";
import { ReferrerSelect } from "@/components/referrals/referrer-select";
import { useCan, useCurrentUserId } from "@/components/common/permissions";
import { CustomerNotesDrawer, SourceCell } from "@/components/customers/customers-manager";
import { useCustomer360 } from "@/components/customers/customer-360/customer-360-modal";
import { useSheetData } from "@/components/common/sheet-data";
import { staffName, staffOptions, type StaffRef } from "@/components/common/user-avatar";
import { DASH, StatusTag } from "@/components/common/cells";
import { ClearableSelect } from "@/components/common/clearable-select";
import { ClearFilters, SearchInput } from "@/components/common/filter-controls";
import { formatIdr, formatRupiah } from "@/lib/currency";
import { Page, PageHeader, PageToolbar } from "@/components/layout/page";
import { appointmentStats, newCustomerAppointmentIds } from "@/lib/appointments";
import { confirmStatus, isArrived } from "@/lib/kpi";
import { cardMoney } from "@/lib/cards";
import { StatCard } from "@/components/common/stat-card";
import { matchesNameOrPhone } from "@/lib/customers";
import { withoutSheetNotes } from "@/lib/sheet-data";
import { isValidPhone, normalizePhone, phoneQuery } from "@/lib/phone";
import { toast } from "@/lib/toast";
import {
  BOOKING_STATUSES, BOOKING_STATUS_COLORS, VISIT_STATUSES, VISIT_STATUS_COLORS,
  type Appointment, type AppointmentCustomer, type AppointmentPatch, type BookingStatus, type VisitStatus,
} from "@/types/appointment";
import type { Service } from "@/types/service";
import { useServiceGroups } from "@/components/common/service-groups";
import type { TreatmentCard } from "@/types/card";
import type { Customer } from "@/types/customer";
import type { Tour } from "@/types/tour";

export type AppointmentStaff = StaffRef & { status: string; department: string | null };

// Thứ tự nhóm khi "Nhóm theo xác nhận": Confirmed trước, còn lại giữ thứ tự gốc.
const GROUP_ORDER = ["confirmed", ...BOOKING_STATUSES.filter((s) => s !== "confirmed")] as const;

/** Status lịch hẹn (Chưa đến / Đã đến / Đang thực hiện / Đã thực hiện / Đổi lịch) — dùng chung cột Sales Status. */
export function VisitStatusTag({ status }: { status: VisitStatus }) {
  const t = useTranslations("appointments.visitStatus");
  return <StatusTag color={VISIT_STATUS_COLORS[status]} label={t(status)} />;
}

/** Xác nhận đặt lịch (Chờ xác nhận / Đã xác nhận / Huỷ / Đổi lịch). */
export function BookingStatusTag({ status }: { status: BookingStatus }) {
  const t = useTranslations("appointments.bookingStatus");
  return <StatusTag color={BOOKING_STATUS_COLORS[status]} label={t(status)} />;
}

export function AppointmentsManager({ appointments, customers, staff, services, initialCustomer, visitChoices, cards, cardTours, cardMe }: {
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
}) {
  const t = useTranslations("appointments");
  const tc = useTranslations("cards");
  const groups = useServiceGroups();
  const can = useCan();
  const canEdit = can("appointments.edit");
  // Điện thoại: hàng đợi thẻ thay bảng; tablet vẫn dùng bảng.
  // Cảm ứng (Sales dùng tablet) / điện thoại: mặc định lịch Hôm nay (trừ khi mở theo 1 khách), tự tải lại khi quay về.
  const touch = useIsTouch();
  const mobile = useIsMobile();
  const board = mobile;
  useRefreshOnReturn(touch || mobile);
  const [search, setSearch] = useState("");
  const [dates, setDates] = useState(() => {
    const today = dayjs().format("YYYY-MM-DD");
    return (touch || mobile) && !initialCustomer ? { from: today, to: today } : { from: "", to: "" };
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

  // Lọc theo ngày hẹn (giờ máy); chỉ chọn "từ" = đúng 1 ngày.
  const inRange = (day: string) => !dates.from || (day >= dates.from && day <= (dates.to || dates.from));
  const statusOptions = BOOKING_STATUSES.map((value) => ({ value, label: t(`bookingStatus.${value}`) }));
  const visitOptions = VISIT_STATUSES.map((value) => ({ value, label: t(`visitStatus.${value}`) }));
  const customerMap = new Map(customers.map((customer) => [customer.id, customer]));
  // Tính trên mọi lịch (không theo bộ lọc) — lọc ngày không làm khách cũ thành khách mới.
  const newIds = newCustomerAppointmentIds(rows);
  // Lọc mọi điều kiện trừ Trạng thái → đếm số lịch từng trạng thái cho chip lọc (cảm ứng).
  const beforeVisit = rows.filter((row) => {
    const customer = customerMap.get(row.customer_id);
    return customer && (!customerFilter || row.customer_id === customerFilter)
      && inRange(dayjs(row.scheduled_at).format("YYYY-MM-DD"))
      && (!booking || confirmStatus(row) === booking)
      && matchesNameOrPhone(customer.full_name, customer.phone, search);
  });
  const filtered = beforeVisit.filter((row) => !visit || row.visit_status === visit);
  // Hàng đợi 1 ngày: theo giờ hẹn tăng dần (khách sắp tới lên đầu).
  const singleDay = !!dates.from && (!dates.to || dates.to === dates.from);
  const queue = board && singleDay ? [...filtered].sort((a, b) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at)) : filtered;
  // Thẻ đang hiệu lực theo lịch bán; cọc chưa trừ vào thẻ nào của khách (thẻ mới sẽ trừ phần này).
  const activeCards = cards.filter((c) => !c.cancelled_at);
  const cardByAppointment = new Map(activeCards.filter((c) => c.appointment_id).map((c) => [c.appointment_id!, c]));
  const depositLeft = (customerId: string) => Math.max((customerMap.get(customerId)?.deposit_amount ?? 0)
    - activeCards.filter((c) => c.customer_id === customerId).reduce((s, c) => s + c.deposit_used, 0), 0);
  const openCard = cardId ? cards.find((c) => c.id === cardId) ?? (sheetCard?.id === cardId ? sheetCard : undefined) : undefined;
  const stats = appointmentStats(filtered, (row) => {
    const card = cardByAppointment.get(row.id);
    return card ? cardMoney(card) : null;
  });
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
  // Nút Hôm nay / Ngày mai sáng lên khi đang lọc đúng ngày đó.
  const dayButton = (offset: number, label: string) => {
    const on = singleDay && dates.from === dayOf(offset);
    return <Button aria-pressed={on} type={on ? "primary" : "default"} ghost={on} onClick={() => pickDay(offset)}>{label}</Button>;
  };
  const columns: TableProps<Appointment>["columns"] = [
    // Giờ to ở trên, ngày nhỏ bên dưới — giống cột lịch ở Booking management.
    { title: t("date"), width: 130, fixed: "left", sorter: (a, b) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at),
      render: (_, row) => <div className="leading-tight tabular-nums">
        <div className="font-medium">{dayjs(row.scheduled_at).format("HH:mm")}</div>
        <div className="mt-0.5 text-xs text-muted-foreground">{dayjs(row.scheduled_at).format("DD/MM/YYYY")}</div>
      </div> },
    // Tên (bấm mở popup hồ sơ 360°; + chấm xanh = khách mới) + SĐT · nhóm DV + icon mở drawer sửa lịch (hiện khi hover dòng).
    { title: t("name"), width: 240, fixed: "left", render: (_, row) => {
      const customer = customerMap.get(row.customer_id);
      const cats = groups.label(row.service_categories);
      const teleNotes = withoutSheetNotes(customer?.notes, sheet.show); // tắt sheet cũ → bỏ ghi chú "[Sheet]" (drawer vẫn đủ)
      return <div className="flex items-center justify-between gap-1">
        <div className="min-w-0 flex-1">
        <NamePhone phone={customer?.phone} title={customer?.full_name}
          name={<><button type="button" aria-label={t("openProfile")} title={t("openProfile")} onClick={() => c360.open(row.customer_id)}
            className="font-medium hover:text-primary hover:underline">{customer?.full_name}</button>{newIds.has(row.id) && <span role="img" aria-label={t("newCustomer")} title={t("newCustomer")}
            className="ms-1 inline-block size-2 rounded-full bg-success align-super" />}</>}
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
      return c ? <SourceCell customer={{ ...c, thread: c.thread_link ? { link: c.thread_link } : null } as unknown as Customer} /> : null;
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
    { title: t("confirmation"), width: 170, render: (_, row) => <VisitStatusTag status={row.visit_status} /> },
    // Cột Nhóm dịch vụ đã gộp vào ô Khách hàng (sau SĐT).
    // Thẻ liệu trình: có thẻ → chỉ mã thẻ (bấm mở thẻ xem chi tiết); khách đã đến chưa có thẻ → giỏ hàng bán thẻ.
    { title: tc("column"), width: 140, render: (_, row) => {
      const card = cardByAppointment.get(row.id);
      if (card) return <button type="button" onClick={() => setCardId(card.id)}
        className="cursor-pointer font-medium text-primary hover:underline">{card.code}</button>;
      if (!cardMe.canEdit) return DASH;
      const arrived = isArrived(row.visit_status);
      return <Button type="text" aria-label={t("sellCard")} title={arrived ? t("sellCard") : t("sellCardNeedsArrival")} disabled={!arrived}
        icon={<ShoppingCart className="size-4" />} onClick={() => setSellFor(row)} />;
    } },
    // Tài chính (từ thẻ): Giá trị thẻ / Đã thu / Công nợ; chưa có thẻ → cọc chưa trừ của khách.
    { title: t("finance"), width: 230, render: (_, row) => {
      const card = cardByAppointment.get(row.id);
      const line = (label: string, value: React.ReactNode) => <>
        <span className="text-muted-foreground">{label}</span><span className="text-right">{value}</span>
      </>;
      if (!card) return <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 tabular-nums">
        {line(t("deposit"), formatIdr(depositLeft(row.customer_id)))}
      </div>;
      const m = cardMoney(card);
      return <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 tabular-nums">
        {line(t("cardValue"), formatIdr(m.value))}
        {line(t("paidTotal"), <span className="text-success">{formatIdr(m.collected)}</span>)}
        {line(t("due"), <DueText due={m.due} />)}
      </div>;
    } },
    // Nhân sự: Telesales · Sales · Master gộp 1 cột, đứng sát nhau trên 1 hàng (cột hẹp thì tự xuống dòng);
    // người chưa gán thì bỏ qua, hover thấy vai trò. Chỉ xem — đổi Sales / Master trong drawer.
    { title: t("staffColumn"), width: 300, render: (_, row) => {
      const people = ([["staff", row.staff_id], ["sales", row.sales_id], ["master", row.technician_id]] as const)
        .filter(([, id]) => id);
      return people.length
        ? <div className="flex flex-wrap items-center gap-x-3 gap-y-1">{people.map(([role, id]) =>
          <span key={role} title={t(role)} className="flex max-w-36 min-w-0">{staffName(staff, id)}</span>)}</div>
        : DASH;
    } },
    // Cột Người tạo tạm ẩn — dữ liệu created_by vẫn ghi + vẫn tải.
    // Note Sales: ghi chú Sales gần nhất (tiêu đề + người ghi · nội dung), bấm mở drawer Ghi chú Sales.
    { title: t("salesNotesColumn"), width: 300, render: (_, row) => <NoteCell notes={row.sales_notes} staff={staff}
      label={t("salesNotesColumn")} emptyText={canEdit ? `+ ${t("addNote")}` : "—"} onOpen={() => setNotesOpen({ id: row.id, field: "sales_notes" })} /> },
  ];

  return <Page>
    <PageHeader title={t("title")} />
    {/* Số liệu theo bộ lọc đang áp (thứ tự khối: Thẻ số liệu → Thanh lọc, như Booking management). */}
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
      <StatCard label={t("statTotal")} value={stats.total} icon={Users} />
      <StatCard label={t("statArrived")} value={stats.arrived} icon={CircleCheck} iconTone="success" />
      <StatCard label={t("statCancelled")} value={stats.cancelled} icon={CalendarX2} iconTone="destructive" />
      <StatCard label={t("statWaiting")} value={stats.waiting} icon={Clock} iconTone="warning" />
      <StatCard label={t("statBill")} value={formatRupiah(stats.bill)} icon={ReceiptText} iconTone="info" />
      <StatCard label={t("statCollected")} value={formatRupiah(stats.collected)} icon={HandCoins} iconTone="success" />
      <StatCard label={t("statDue")} value={formatRupiah(stats.due)} icon={Wallet} iconTone="warning" />
    </div>
    <PageToolbar>
      {canEdit && <Button type="primary" icon={<CalendarPlus className="size-4" />}
        onClick={() => setCreating(true)}>{t("create")}</Button>}
      <SearchInput value={search} placeholder={t("search")} onChange={(v) => { setSearch(v); resetPage(); }} />
      <DateRangePicker from={dates.from} to={dates.to} onChange={(r) => { setDates(r); resetPage(); }} placeholder={t("allDates")} />
      {dayButton(0, t("today"))}
      {dayButton(1, t("tomorrow"))}
      {board ? null : <ClearableSelect value={visit} ariaLabel={t("confirmation")} className="min-w-40" placeholder={t("allArrivals")}
        options={visitOptions} onChange={(v) => { setVisit(v); resetPage(); }} />}
      <ClearableSelect value={booking} ariaLabel={t("bookingConfirm")} className="min-w-40" placeholder={t("allBookingConfirms")}
        options={statusOptions} onChange={(v) => { setBooking(v); resetPage(); }} />
      {board ? null : <Button aria-pressed={grouped} type={grouped ? "primary" : "default"} ghost={grouped}
        icon={<Rows3 className="size-4" />} onClick={() => setGrouped(!grouped)}>{t("groupByConfirm")}</Button>}
      {customerFilter ? <Button onClick={() => { setCustomerFilter(""); resetPage(); }}>{t("allCustomers")}</Button> : null}
      <ClearFilters show={!!(search || dates.from || visit || booking || customerFilter)} onClick={clearFilters} />
    </PageToolbar>
    {/* Cảm ứng: chip Trạng thái có số đếm (chạm 1 lần, tự xuống dòng) thay ô chọn. */}
    {board ? <div role="group" aria-label={t("confirmation")} className="flex flex-wrap gap-2">
      {[{ value: "", label: t("all"), count: beforeVisit.length },
        ...VISIT_STATUSES.map((s) => ({ value: s, label: t(`visitStatus.${s}`), count: beforeVisit.filter((r) => r.visit_status === s).length }))]
        .filter((c) => !c.value || c.count || c.value === visit)
        .map((c) => {
          const on = visit === c.value;
          return <Button key={c.value || "all"} shape="round" aria-pressed={on} type={on ? "primary" : "default"}
            onClick={() => { setVisit(c.value); resetPage(); }}>
            {c.label}<span className={on ? "opacity-80" : "text-muted-foreground"}>{c.count}</span>
          </Button>;
        })}
    </div> : null}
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
        <DataTable columns={columns} dataSource={items} scroll={{ x: 1990 }} pageSize={30} rowClassName="group" onChange={c360.onTableChange} />
      </section> : null;
    }) : <DataTable columns={columns} dataSource={filtered} scroll={{ x: 1990 }} empty={t("empty")}
      page={page} onPageChange={setPage} pageSize={30} rowClassName="group" onChange={c360.onTableChange} />}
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
  const a = appointment;
  return <NotesDrawer open={a !== null} staff={staff} notes={a?.[field] ?? []}
    onAdd={canEdit && a ? (input) => addAppointmentNote(a.id, field, input) : undefined}
    canDelete={(n) => canEdit && !!n.id && n.by_id === me}
    onDelete={(n) => a && n.id ? deleteAppointmentNote(a.id, field, n.id) : Promise.resolve({})}
    onClose={onClose} />;
}

type CreateValues = Required<Pick<AppointmentPatch, "scheduled_at">> & Omit<AppointmentPatch, "scheduled_at"> & {
  customer_id?: string;
  /** Tạo nhanh khách mới (stage Booking) — thay cho customer_id. */
  new_name?: string;
  new_phone?: string;
  /** Người giới thiệu của khách tạo nhanh (chọn có sẵn hoặc "+ Thêm" ngay trong ô). */
  new_referrer?: string | null;
  /** Ghi chú lúc tạo (nhãn chọn nhanh + nội dung) → ghi chú đầu tiên trên timeline của lịch. */
  note_title?: string;
  note?: string;
};

// Danh sách chọn khách (mọi khách, 4 cột) — tải 1 lần/phiên khi mở form, xoá sau khi tạo lịch (có thể vừa tạo khách mới).
let pickCache: Promise<PickCustomer[]> | null = null;
function usePickCustomers(open: boolean) {
  const t = useTranslations("common");
  const [list, setList] = useState<PickCustomer[]>([]);
  useEffect(() => {
    if (!open) return;
    let live = true;
    pickCache ??= loadPickCustomers().catch((e: unknown) => { pickCache = null; throw e; });
    pickCache.then((rows) => { if (live) setList(rows); }, () => { if (live) toast.error(t("loadFailed")); });
    return () => { live = false; };
  }, [open, t]);
  return list;
}

// Dùng chung: /appointments (nút Thêm) và /customers (nút thêm lịch ở cột Lịch hẹn).
export function CreateAppointmentDrawer({ open, onClose, onCreated, initialCustomer, customers, staff }: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  initialCustomer: string;
  customers: AppointmentCustomer[];
  staff: AppointmentStaff[];
}) {
  const t = useTranslations("appointments");
  const tr = useTranslations("referrals");
  const tn = useTranslations("notes");
  const groups = useServiceGroups();
  const [form] = Form.useForm<CreateValues>();
  const [pending, start] = useTransition();
  const [quick, setQuick] = useState(false); // khách chưa có trong CRM → nhập tên + SĐT
  const [search, setSearch] = useState("");
  const staffId = Form.useWatch("staff_id", form);
  // Trang chỉ gửi khách đang hiển thị → gộp thêm danh sách chọn đầy đủ (tải khi mở form).
  const picked = usePickCustomers(open);
  const choices = useMemo(() => {
    if (!picked.length) return customers;
    const seen = new Set(picked.map((c) => c.id)); // danh sách đủ đã xếp theo tên → giữ thứ tự đó
    return [...picked, ...customers.filter((c) => !seen.has(c.id))];
  }, [customers, picked]);
  const customerStaff = (id?: string) => choices.find((c) => c.id === id)?.staff_id ?? undefined;

  // Chuyển sang tạo nhanh: điền sẵn từ ô tìm (toàn số → SĐT, còn lại → tên).
  const startQuick = () => {
    const q = search.trim();
    const phone = phoneQuery(q);
    form.setFieldsValue(phone ? { new_phone: phone } : { new_name: q });
    setQuick(true);
  };
  const close = () => { setQuick(false); onClose(); };

  const onFinish = ({ customer_id, new_name, new_phone, new_referrer, ...values }: CreateValues) => start(async () => {
    try {
      const customer = quick
        ? { full_name: new_name ?? "", phone: new_phone ?? "", referrer_id: new_referrer || null }
        : customer_id ?? "";
      const result = await createAppointment(customer, { ...values, note: values.note ?? "", note_title: values.note_title ?? "" });
      if (result.error) toast.error(result.error);
      else { pickCache = null; toast.success(t("saved")); setQuick(false); onCreated(); }
    } catch { toast.error(t("saveError")); }
  });

  const toggle = (label: string, onClick: () => void) =>
    <Button type="link" size="small" className="h-auto p-0" onClick={onClick}>{label}</Button>;

  return <FormDrawer open={open} onClose={close} submitText={t("create")}
    pending={pending} onSubmit={() => form.submit()}>
    <Form form={form} layout="vertical" requiredMark={false} disabled={pending} onFinish={onFinish}
      // Chọn khách → Telesales tự điền theo khách (vẫn đổi được).
      onValuesChange={(changed: Partial<CreateValues>) => {
        if ("customer_id" in changed) form.setFieldValue("staff_id", customerStaff(changed.customer_id));
      }}
      // Ngày giờ hẹn mặc định = bây giờ (drawer huỷ khi đóng → mỗi lần mở lấy giờ mới).
      initialValues={{ customer_id: initialCustomer || undefined, staff_id: customerStaff(initialCustomer), scheduled_at: nowMinute() }}>
      {quick ? <>
        <Form.Item name="new_name" label={t("name")} rules={[{ required: true, whitespace: true, message: t("enterName") }, { max: 200 }]}>
          <Input autoFocus />
        </Form.Item>
        <Form.Item name="new_phone" label={t("phone")} normalize={normalizePhone} rules={[
          { required: true, message: t("enterPhone") },
          { validator: (_, v?: string) => !v || isValidPhone(v) ? Promise.resolve() : Promise.reject(new Error(t("phoneInvalid"))) },
        ]}>
          <Input inputMode="tel" autoComplete="off" />
        </Form.Item>
        <div className="-mt-3 mb-4">{toggle(t("pickExisting"), () => setQuick(false))}</div>
        {/* Người giới thiệu (1 hàng): chọn có sẵn hoặc "+ Thêm người giới thiệu" ngay trong ô. */}
        <Form.Item name="new_referrer" label={tr("referrer")}>
          <ReferrerSelect />
        </Form.Item>
      </> : <Form.Item name="customer_id" label={t("name")} rules={[{ required: true, message: t("chooseCustomer") }]}
        extra={toggle(t("quickCustomer"), startQuick)}>
        <Select showSearch={{ optionFilterProp: "label", onSearch: setSearch }} placeholder={t("chooseCustomer")}
          // Tìm không thấy → nút tạo nhanh ngay trong dropdown.
          notFoundContent={search.trim() ? toggle(t("quickCreate", { name: search.trim() }), startQuick) : undefined}
          options={choices.map((c) => ({ value: c.id, label: [c.full_name, c.phone].filter(Boolean).join(" · ") }))} />
      </Form.Item>}
      <Form.Item name="staff_id" label={t("staff")}>
        <Select allowClear showSearch={{ optionFilterProp: "title" }} placeholder={t("choose")}
          options={staffOptions(staff, staffId)} />
      </Form.Item>
      <Form.Item name="scheduled_at" label={t("date")} trigger="onSave" rules={[{ required: true, message: t("chooseDate") }]}>
        <AppointmentDate className="w-full" onSave={() => {}} />
      </Form.Item>
      {/* Telesales chỉ chọn nhóm; dịch vụ chi tiết điền sau trên bảng lịch hẹn / tour. */}
      <Form.Item name="service_categories" label={t("serviceCategories")}>
        <Select mode="multiple" allowClear placeholder={t("choose")} options={groups.options} />
      </Form.Item>
      {/* Ghi chú: cùng kiểu ô soạn ghi chú ở drawer lịch (chip nhãn → nội dung). */}
      <Form.Item label={t("note")} className="mb-0">
        <div className="flex flex-col gap-2">
          <Form.Item name="note_title" noStyle><NoteTitleChips /></Form.Item>
          <Form.Item name="note" noStyle>
            <Input.TextArea autoSize={{ minRows: 3, maxRows: 8 }} maxLength={10000} placeholder={tn("textPlaceholder")}
              aria-label={tn("textLabel")} />
          </Form.Item>
        </div>
      </Form.Item>
    </Form>
  </FormDrawer>;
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
