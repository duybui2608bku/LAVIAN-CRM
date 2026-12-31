"use client";

import { useMemo, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button, Form, Image, Select, Skeleton, type TableProps } from "antd";
import dayjs from "dayjs";
import { useTranslations } from "next-intl";
import { CalendarDays, CalendarPlus, CircleAlert, CircleCheck, Clock, Copy, MessageCircleMore, PanelRightOpen } from "lucide-react";

import { addAppointmentNote, deleteAppointmentNote, getAppointmentLogs, patchAppointment } from "@/app/(app)/appointments/actions";
import { AppointmentLogTimeline } from "@/components/customers/appointment-history-drawer";
import { BookingTabs } from "@/components/appointments/booking-tabs";
import { AppointmentDate } from "@/components/appointments/appointment-date";
import { AppointmentNotesDrawer } from "@/components/appointments/appointments-manager";
import { CreateAppointmentDrawer } from "@/components/appointments/create-appointment-drawer";
import { BookingStatusTag, VisitStatusTag } from "@/components/appointments/status-tags";
import { DASH, DateTimeCell, StatusTag } from "@/components/common/cells";
import { ClearableSelect } from "@/components/common/clearable-select";
import { DataTable } from "@/components/common/data-table";
import { DateRangePicker } from "@/components/common/date-picker";
import { MessagesModal, type MessagesCustomer } from "@/components/appointments/messages-modal";
import { useCustomer360 } from "@/components/customers/customer-360/customer-360-modal";
import { ClearFilters, SearchInput } from "@/components/common/filter-controls";
import { FilterTabs } from "@/components/common/filter-tabs";
import { FormDrawer } from "@/components/common/form-drawer";
import { NamePhone } from "@/components/common/name-phone";
import { NoteCell, NotesPanel } from "@/components/common/notes";
import { useCan, useCurrentUserId } from "@/components/common/permissions";
import { Section } from "@/components/common/section";
import { SourceIcon } from "@/components/common/source-icon";
import { StatCard } from "@/components/common/stat-card";
import { staffName, staffOptions } from "@/components/common/user-avatar";
import { SourceCell } from "@/components/customers/customer-cells";
import { Page, PageHeader, PageToolbar } from "@/components/layout/page";
import { useMoney } from "@/hooks/use-money";
import { matchesNameOrPhone } from "@/lib/customers";
import { formatISODate } from "@/lib/date";
import { rangeOf } from "@/lib/date-presets";
import { confirmStatus, isArrived, type ConfirmStatus } from "@/lib/kpi";
import { TODOS, todoOf, type Todo } from "@/lib/telesales-kpi";
import { toast } from "@/lib/toast";
import {
  BOOKING_STATUSES,
  type Appointment,
  type AppointmentCustomer,
  type AppointmentPatch,
  type AppointmentStaff,
} from "@/types/appointment";
import type { Service } from "@/types/service";
import { useServiceGroups } from "@/components/common/service-groups";

/** Khách kèm cột cần cho bảng Booking (cọc + nguồn). */
export type BookingCustomer = AppointmentCustomer & {
  created_at: string; // ngày tạo khách — cột cuối bảng
  deposit_amount: number | null;
  payment_confirm_url: string | null; // ảnh xác nhận thanh toán cọc
  instagram_username: string | null;
};

/** `late`, `confirm` chỉ mở từ Việc cần làm ở tab KPI (`?todo=&staff=&from=&to=`), không có sẵn trên hàng tab. */
type Tab = "today" | "tomorrow" | "action" | "all" | Todo;
type Status = (typeof BOOKING_STATUSES)[number] | "show_up";

/** Trạng thái hiển thị: đã check-in → Đã đến, còn lại theo xác nhận lịch (Huỷ / Đổi lịch đọc từ visit_status). */
const statusOf = (a: Appointment): Status => (isArrived(a.visit_status) ? "show_up" : confirmStatus(a));
/** Ngày hẹn YYYY-MM-DD giờ máy (Date thuần: dayjs().format chậm rõ trên ~10.000 lịch). */
const dayOf = (a: Appointment) => formatISODate(new Date(a.scheduled_at));
/** Cần xử lý: lịch từ hôm nay trở đi, chưa đến, còn chờ xác nhận hoặc cần đổi lịch. */
const needsAction = (a: Appointment, today: string) =>
  !isArrived(a.visit_status) &&
  (confirmStatus(a) === "pending" || confirmStatus(a) === "rescheduled") &&
  dayOf(a) >= today;

export function BookingsManager({
  appointments,
  customers,
  staff,
  services,
}: {
  appointments: Appointment[];
  customers: BookingCustomer[];
  staff: AppointmentStaff[];
  services: Service[];
}) {
  const groups = useServiceGroups();
  const fmtMoney = useMoney();
  const t = useTranslations("bookings");
  const ta = useTranslations("appointments");
  const tc = useTranslations("customers");
  const tm = useTranslations("common");
  const can = useCan();
  const canEdit = can("appointments.edit");

  const params = useSearchParams();
  const todo = TODOS.find((k) => k === params.get("todo"));
  const [now] = useState(() => Date.now());
  const [tab, setTab] = useState<Tab>(todo ?? "today");
  const [dates, setDates] = useState(() => (todo ? rangeOf(params) : { from: "", to: "" })); // khoảng ngày hẹn tự chọn (tab Cần xử lý / Tất cả)
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [staffId, setStaffId] = useState((todo && params.get("staff")) || "");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [editId, setEditId] = useState<string | null>(null); // drawer sửa lịch
  const [notesId, setNotesId] = useState<string | null>(null); // drawer ghi chú (id → nhận note mới sau revalidate)
  const [today] = useState(() => dayjs().format("YYYY-MM-DD"));
  const tomorrow = dayjs(today).add(1, "day").format("YYYY-MM-DD");
  // Tab Hôm nay / Ngày mai = đúng ngày đó → ô ngày luôn hiện khoảng đang lọc.
  const dayTab = tab === "today" ? today : tab === "tomorrow" ? tomorrow : "";
  const range = dayTab ? { from: dayTab, to: dayTab } : dates;
  const pickTab = (v: Tab) => {
    setTab(v);
    if (v === "today" || v === "tomorrow") setDates({ from: "", to: "" });
  };

  const rows = appointments;

  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  // Nhóm dịch vụ Telesales chọn.
  const serviceText = (a: Appointment) => a.service_categories.map(groups.name).filter(Boolean).join(", ");

  const statusLabel = (s: Status) => (s === "show_up" ? ta("showUp") : ta(`bookingStatus.${s}`));
  const statusTag = (s: Status) =>
    s === "show_up" ? <StatusTag color="green" label={statusLabel(s)} /> : <BookingStatusTag status={s} />;
  // Option select = chữ trần; tag màu chỉ ở ô hiển thị.
  const statusOptions = BOOKING_STATUSES.map((value) => ({ value, label: statusLabel(value) }));

  // Lịch của khách đã xoá không hiện.
  const visible = useMemo(() => rows.filter((a) => customerMap.has(a.customer_id)), [rows, customerMap]);

  // Card tính trên toàn bộ lịch (không theo bộ lọc).
  const counts = useMemo(() => {
    const c = { today: 0, pending: 0, action: 0, showUp: 0 };
    for (const a of visible) {
      const isToday = dayOf(a) === today;
      if (isToday) {
        c.today++;
        if (isArrived(a.visit_status)) c.showUp++;
        else if (confirmStatus(a) === "pending") c.pending++;
      }
      if (needsAction(a, today)) c.action++;
    }
    return c;
  }, [visible, today]);

  const q = search.trim().toLowerCase();
  const filtered = visible
    .filter((a) => {
      const day = dayOf(a);
      const c = customerMap.get(a.customer_id)!;
      return (
        (!range.from || (day >= range.from && day <= (range.to || range.from))) &&
        (tab !== "action" || needsAction(a, today)) &&
        ((tab !== "late" && tab !== "confirm") || todoOf(a, now) === tab) &&
        (!status || statusOf(a) === status) &&
        (!staffId || a.staff_id === staffId) &&
        (!q || matchesNameOrPhone(c.full_name, c.phone, q) || serviceText(a).toLowerCase().includes(q))
      );
    })
    // Tất cả (không chọn ngày): lịch mới nhất trước; còn lại theo giờ hẹn tăng dần.
    .sort((a, b) => (tab === "all" && !range.from ? -1 : 1) * (Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at)));

  // Lọc đổi → về trang 1 (điều chỉnh ngay trong render, không effect).
  const filterKey = `${tab}|${dates.from}|${dates.to}|${search}|${status}|${staffId}`;
  const [seenKey, setSeenKey] = useState(filterKey);
  if (seenKey !== filterKey) {
    setSeenKey(filterKey);
    setPage(1);
  }

  // Popup 360°: Trước/Tiếp theo khách của danh sách đang lọc.
  const c360 = useCustomer360({ ids: filtered.map((a) => a.customer_id), staff, fromUrl: true });
  const [chatFor, setChatFor] = useState<MessagesCustomer | null>(null); // modal tin SMAX

  const copyReview = async (id: string) => {
    const url = `${window.location.origin}/review?visit=${id}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success(tm("reviewLinkCopied"));
    } catch {
      toast.info(url); // trình duyệt chặn copy → hiện link để copy tay
    }
  };

  const columns: TableProps<Appointment>["columns"] = [
    {
      title: t("colSchedule"),
      key: "schedule",
      width: 130,
      render: (_, a) => (
        <div className="leading-tight tabular-nums">
          <div className="font-medium">{dayjs(a.scheduled_at).format("HH:mm")}</div>
          <div className="mt-0.5 text-xs text-muted-foreground">{dayjs(a.scheduled_at).format("DD/MM/YYYY")}</div>
        </div>
      ),
    },
    {
      title: t("colCustomer"),
      key: "customer",
      width: 260,
      render: (_, a) => {
        const c = customerMap.get(a.customer_id)!;
        const svc = serviceText(a);
        // Bấm tên → popup hồ sơ 360°; tin SMAX mở ở cột Tin nhắn. Hover dòng → icon mở drawer sửa lịch
        // (cột rộng cố định + tên flex-1 → icon thẳng hàng mọi dòng; cảm ứng: luôn hiện).
        return (
          <div className="flex items-center gap-1">
          <NamePhone
            className="flex-1"
            phone={c.phone}
            title={c.full_name}
            extra={svc ? <span title={svc}> · {svc}</span> : null}
            name={
              <button
                type="button"
                title={ta("openProfile")}
                onClick={() => c360.open(c.id)}
                className="max-w-full truncate text-start font-medium hover:text-primary hover:underline"
              >
                {c.full_name}
              </button>
            }
          />
          {canEdit && (
            <Button
              type="text"
              size="small"
              aria-label={ta("openEdit")}
              title={ta("openEdit")}
              icon={<PanelRightOpen className="size-4" />}
              className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
              onClick={() => setEditId(a.id)}
            />
          )}
          </div>
        );
      },
    },
    // Tin nhắn: icon mở modal 30 tin SMAX gần nhất (chưa có hội thoại → "—").
    {
      title: ta("messages"),
      key: "messages",
      width: 90,
      align: "center",
      render: (_, a) => {
        const c = customerMap.get(a.customer_id)!;
        return c.thread_link ? (
          <Button
            type="text"
            size="small"
            aria-label={ta("viewMessages")}
            title={ta("viewMessages")}
            icon={<MessageCircleMore className="size-4" />}
            onClick={() => setChatFor(c)}
          />
        ) : DASH;
      },
    },
    {
      title: t("colDeposit"),
      key: "deposit",
      width: 170,
      align: "right",
      // Có ảnh xác nhận thanh toán → thumbnail nhỏ cạnh số tiền, bấm mở preview to (giống trang Khách hàng).
      render: (_, a) => {
        const c = customerMap.get(a.customer_id);
        const amount = c?.deposit_amount ?? 0;
        return amount > 0 || c?.payment_confirm_url ? (
          <div className="flex items-center justify-end gap-2">
            {c?.payment_confirm_url ? (
              <Image
                src={c.payment_confirm_url}
                alt={tc("paymentConfirm")}
                width={28}
                height={28}
                className="rounded border border-border object-cover"
              />
            ) : null}
            {amount > 0 ? <span className="tabular-nums">{fmtMoney(amount)}</span> : null}
          </div>
        ) : DASH;
      },
    },
    {
      title: t("colTele"),
      key: "staff",
      width: 150,
      render: (_, a) => staffName(staff, a.staff_id),
    },
    {
      title: t("colSource"),
      key: "source",
      width: 150,
      render: (_, a) => {
        const c = customerMap.get(a.customer_id)!;
        return <SourceCell customer={c} />;
      },
    },
    {
      title: t("colStatus"),
      key: "status",
      width: 160,
      // Chỉ xem — đổi trong drawer; Đã đến do Sales xác nhận ở trang Lịch hẹn.
      render: (_, a) => statusTag(statusOf(a)),
    },
    // Trạng thái Sales của chính lịch này, chỉ xem: Sales đổi ở trang Lịch hẹn.
    {
      title: tc("colSalesStatus"),
      key: "salesStatus",
      width: 150,
      render: (_, a) => <VisitStatusTag appointment={a} />,
    },
    // Link đánh giá riêng của lịch (/review?visit=): khách mở ra thấy sẵn Sales, Master. Chỉ lịch đã mua.
    {
      title: tm("reviewLink"),
      key: "review",
      width: 120,
      align: "center",
      render: (_, a) => a.has_card ? (
        <Button
          type="text"
          size="small"
          aria-label={t("copyReview")}
          title={t("copyReview")}
          icon={<Copy className="size-4" />}
          onClick={() => void copyReview(a.id)}
        />
      ) : DASH,
    },
    // Ghi chú lịch hẹn: ô chung (ghi chú cuối · người ghi · ngày giờ · +N), bấm mở drawer ghi chú. Drawer sửa lịch vẫn có khối ghi chú.
    {
      title: t("colNote"),
      key: "notes",
      width: 280,
      render: (_, a) => (
        <NoteCell notes={a.notes} staff={staff} label={t("colNote")}
          emptyText={canEdit ? `+ ${ta("addNote")}` : "—"} onOpen={() => setNotesId(a.id)} />
      ),
    },
    {
      title: tc("colCreated"),
      key: "customerCreated",
      width: 120,
      render: (_, a) => <DateTimeCell value={customerMap.get(a.customer_id)!.created_at} />,
    },
  ];

  const activeFilters = [dates.from, search, status, staffId].filter(Boolean).length;
  const editing = editId ? rows.find((a) => a.id === editId) ?? null : null;

  return (
    <Page>
      <PageHeader title={t("title")} />
      <BookingTabs active="list" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t("kpiToday")} value={counts.today} icon={CalendarDays} />
        <StatCard label={t("kpiPending")} value={counts.pending} icon={Clock} iconTone="warning" />
        <StatCard label={t("kpiAction")} value={counts.action} tone={counts.action ? "destructive" : "muted"} icon={CircleAlert} iconTone="destructive" />
        <StatCard label={t("kpiShowUp")} value={counts.showUp} icon={CircleCheck} iconTone="success" />
      </div>

      <FilterTabs<Tab> value={tab} onChange={pickTab}
        items={(["today", "tomorrow", "action", "all", ...(todo ? [todo] : [])] as const).map((k) => ({ value: k, label: t(`tab.${k}`) }))} />
      <PageToolbar>
        {canEdit && (
          <Button type="primary" icon={<CalendarPlus className="size-4" />} onClick={() => setCreating(true)}>
            {t("create")}
          </Button>
        )}
        <DateRangePicker
          from={range.from}
          to={range.to}
          onChange={(r) => {
            setDates(r);
            if (dayTab) setTab("all");
          }}
          placeholder={ta("allDates")}
        />
        <SearchInput placeholder={t("searchPlaceholder")} value={search} onChange={setSearch} />
        <ClearableSelect
          value={status}
          onChange={setStatus}
          options={[...BOOKING_STATUSES, "show_up" as const].map((s) => ({ value: s, label: statusLabel(s) }))}
          placeholder={t("allStatus")}
          ariaLabel={t("colStatus")}
        />
        <ClearableSelect
          value={staffId}
          onChange={setStaffId}
          options={staffOptions(staff)}
          placeholder={t("allTele")}
          ariaLabel={t("colTele")}
        />
        <ClearFilters
          show={activeFilters > 0}
          onClick={() => {
            setDates({ from: "", to: "" });
            setSearch("");
            setStatus("");
            setStaffId("");
          }}
        />
      </PageToolbar>

      <DataTable
        columns={columns}
        dataSource={filtered}
        onChange={c360.onTableChange}
        scroll={{ x: 1850 }}
        page={page}
        onPageChange={setPage}
        pageSize={30}
        empty={t("empty")}
        rowClassName="group"
      />

      {editing && (
        <BookingDrawer
          key={editing.id}
          appointment={editing}
          customer={customerMap.get(editing.customer_id)}
          service={serviceText(editing)}
          services={services}
          staff={staff}
          statusOptions={statusOptions}
          arrivedTag={statusTag("show_up")}
          onClose={() => setEditId(null)}
        />
      )}

      <CreateAppointmentDrawer
        open={creating}
        onClose={() => setCreating(false)}
        initialCustomer=""
        customers={customers}
        staff={staff}
        onCreated={() => setCreating(false)}
      />
      {c360.modal}
      <MessagesModal customer={chatFor} onClose={() => setChatFor(null)} />
      <AppointmentNotesDrawer appointment={rows.find((a) => a.id === notesId) ?? null} field="notes" staff={staff}
        canEdit={canEdit} onClose={() => setNotesId(null)} />
    </Page>
  );
}

type BookingValues = { scheduled_at: string; staff_id: string; booking_confirm: ConfirmStatus };

/**
 * Drawer sửa lịch ở Quản lý đặt lịch (bảng chỉ xem): giờ hẹn · xác nhận lịch · Telesales. Gửi lên chỉ trường đã đổi.
 * Đầu drawer (chỉ xem, như drawer lịch hẹn): tên khách → icon nguồn · SĐT · dịch vụ. Cuối drawer: ghi chú lịch hẹn.
 */
function BookingDrawer({ appointment: a, customer, service, services, staff, statusOptions, arrivedTag, onClose }: {
  appointment: Appointment;
  customer: BookingCustomer | undefined;
  service: string;
  services: Service[];
  staff: AppointmentStaff[];
  statusOptions: { value: string; label: string }[];
  arrivedTag: React.ReactNode;
  onClose: () => void;
}) {
  const t = useTranslations("bookings");
  const ta = useTranslations("appointments");
  const [form] = Form.useForm<BookingValues>();
  const [pending, start] = useTransition();
  const tl = useTranslations("customers.apptHistory");
  const me = useCurrentUserId();
  const logs = useQuery({
    queryKey: ["appointment-logs", a.id],
    queryFn: async () => {
      const res = await getAppointmentLogs(a.id);
      if (res.error) throw new Error(res.error);
      return res.logs ?? [];
    },
  });
  const arrived = isArrived(a.visit_status);
  const contact = customer?.phone || customer?.instagram_username;

  const submit = (v: BookingValues) => {
    const patch: AppointmentPatch = {};
    if (v.scheduled_at !== a.scheduled_at) patch.scheduled_at = v.scheduled_at;
    if ((v.staff_id || null) !== a.staff_id) patch.staff_id = v.staff_id || null;
    if (!arrived && v.booking_confirm !== confirmStatus(a)) patch.booking_confirm = v.booking_confirm;
    if (!Object.keys(patch).length) return onClose();
    start(async () => {
      const res = await patchAppointment(a.id, patch);
      if (res.error) return void toast.error(res.error);
      toast.success(ta("saved"));
      onClose();
    });
  };

  return (
    <FormDrawer open onClose={onClose} pending={pending} submitText={ta("saveUpdate")} onSubmit={() => form.submit()}
      title={<div className="min-w-0">
        <div className="truncate">{customer?.full_name}</div>
        {/* Dưới tên: icon nguồn + SĐT (khách IG chưa có SĐT → username IG) · dịch vụ. */}
        {customer?.source || contact || service
          ? <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm font-normal text-muted-foreground tabular-nums">
            {customer?.source ? <SourceIcon source={customer.source} className="size-4" /> : null}
            <span className="truncate" title={service || undefined}>{[contact, service].filter(Boolean).join(" · ")}</span>
          </div> : null}
      </div>}>
      <Form form={form} layout="vertical" requiredMark={false} disabled={pending} onFinish={submit}
        initialValues={{ scheduled_at: a.scheduled_at, staff_id: a.staff_id ?? "", booking_confirm: confirmStatus(a) }}>
        <Form.Item name="scheduled_at" label={t("colSchedule")} trigger="onSave"
          rules={[{ required: true, message: ta("chooseDate") }]}>
          <AppointmentDate className="w-full" onSave={() => {}} />
        </Form.Item>
        {/* Khách đã đến (Sales xác nhận ở Quản lý bán hàng) → chỉ xem. */}
        {arrived ? (
          <Form.Item label={t("colStatus")}>{arrivedTag}</Form.Item>
        ) : (
          <Form.Item name="booking_confirm" label={t("colStatus")}>
            <Select options={statusOptions} />
          </Form.Item>
        )}
        <Form.Item name="staff_id" label={t("colTele")}>
          <ClearableSelect options={staffOptions(staff, a.staff_id)} placeholder={ta("choose")} ariaLabel={t("colTele")} />
        </Form.Item>
      </Form>
      {/* Ghi chú lịch hẹn: soạn + timeline ngay trong drawer (ngoài Form → lưu độc lập với nút Lưu). Xoá: chỉ note của mình. */}
      <Section title={t("colNote")} className="mt-6">
        <NotesPanel notes={a.notes} staff={staff} autoFocus={false}
          onAdd={(input) => addAppointmentNote(a.id, "notes", input)}
          canDelete={(n) => !!n.id && n.by_id === me}
          onDelete={(n) => n.id ? deleteAppointmentNote(a.id, "notes", n.id) : Promise.resolve({})} />
      </Section>
      {/* Lịch sử thay đổi lịch này (đổi giờ, xác nhận, Telesales…) — log DB do trigger ghi. Chưa tải xong → skeleton. */}
      <Section title={tl("history")} className="mt-6">
        {logs.isPending ? <Skeleton active paragraph={{ rows: 2 }} />
          : logs.error ? <p className="text-sm text-destructive">{logs.error.message}</p>
          : <AppointmentLogTimeline logs={logs.data} staff={staff} services={services} />}
      </Section>
    </FormDrawer>
  );
}
