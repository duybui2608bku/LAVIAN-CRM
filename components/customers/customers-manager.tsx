"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  Badge,
  Button,
  Form,
  Image,
  Input,
  Select,
  type TableProps,
} from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import {
  BellPlus,
  CalendarPlus,
  History,
  MessageCircleMore,
  PanelRightOpen,
  UserPlus,
} from "lucide-react";

import {
  addCustomerNote,
  createCustomer,
  searchSheetCustomers,
  updateCustomer,
} from "@/app/(app)/customers/actions";
import { NoteCell, NotesDrawer, NotesPanel } from "@/components/common/notes";
import { Section } from "@/components/common/section";
import { CreateAppointmentDrawer, VisitStatusTag, type AppointmentStaff } from "@/components/appointments/appointments-manager";
import { AppointmentDate, nowMinute } from "@/components/appointments/appointment-date";
import { ClearableSelect, type SelectOption } from "@/components/common/clearable-select";
import { useCan } from "@/components/common/permissions";
import { useSheetData } from "@/components/common/sheet-data";
import { DataTable } from "@/components/common/data-table";
import { MessagesModal, type MessagesCustomer } from "@/components/appointments/messages-modal";
import { useCustomer360 } from "@/components/customers/customer-360/customer-360-modal";
import { NamePhone } from "@/components/common/name-phone";
import { AppointmentHistoryDrawer } from "@/components/customers/appointment-history-drawer";
import { CustomerPipeline, type PipelineAppointment } from "@/components/customers/customer-pipeline";
import { CustomerRemindersPopover } from "@/components/reminders/customer-reminders-popover";
import { FormDrawer } from "@/components/common/form-drawer";
import { ImageUpload } from "@/components/common/image-upload";
import { DatePicker, DateRangePicker } from "@/components/common/date-picker";
import { DASH, DateTimeCell, StatusTag } from "@/components/common/cells";
import { ClearFilters, SearchInput } from "@/components/common/filter-controls";
import { RegionSelect } from "@/components/common/region-select";
import { SOURCE_OPTIONS, SourceIcon } from "@/components/common/source-icon";
import { staffName, staffOptions, type StaffRef } from "@/components/common/user-avatar";
import { Page, PageHeader, PageToolbar } from "@/components/layout/page";
import { nearestByCustomer } from "@/lib/appointments";
import { formatRupiah } from "@/lib/currency";
import { PROVINCES } from "@/lib/id-regions";
import { matchesCustomerFilters, optionLabel } from "@/lib/customers";
import { CONVERTED_STATUS, instagramUsername, isFollowUpStage, needsServiceGroup, phoneOptional, SHOW_UP_STAGE } from "@/lib/customer-options";
import { formatPhone, isValidPhone, normalizePhone } from "@/lib/phone";
import { nextPending, reminderState } from "@/lib/reminders";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { waNumber } from "@/lib/wa";
import type { Customer, CustomerInput, CustomerNote, EnumKind, EnumOption } from "@/types/customer";
import type { Reminder, ReminderState } from "@/types/reminder";
import { useServiceGroups } from "@/components/common/service-groups";
import { ReferrerSelect } from "@/components/referrals/referrer-select";

type Staff = AppointmentStaff;

// Ngày nhắc: quá hạn chữ đỏ, hôm nay chữ cam, còn lại chữ thường.
const REMINDER_TONE: Partial<Record<ReminderState, string>> = { overdue: "text-destructive", today: "text-warning" };

type Filters = {
  search: string;
  stage: string;
  rating: string;
  source: string;
  staffId: string;
  province: string;
  from: string;
  to: string;
};

const EMPTY_FILTERS: Filters = {
  search: "",
  stage: "",
  rating: "",
  source: "",
  staffId: "",
  province: "",
  from: "",
  to: "",
};

export function CustomersManager({
  customers: loaded,
  staff,
  options,
  appointments,
  stages,
  title,
  reminders,
  sheetDays = [],
}: {
  /** Ngày tạo (`YYYY-MM-DD`) của khách sheet cũ đang ẩn — server không gửi cả dòng, pipeline vẫn đếm đủ. */
  sheetDays?: string[];
  /** Có = hiện cột Nhắc hẹn (Booking management). */
  reminders?: Reminder[];
  /** Trang con lọc sẵn theo stage (vd Booking management): ẩn pipeline, ô lọc stage chỉ còn các stage này. */
  stages?: readonly string[];
  title?: string;
  customers: Customer[];
  staff: Staff[];
  options: EnumOption[];
  appointments: PipelineAppointment[];
}) {
  const groups = useServiceGroups();
  const t = useTranslations("customers");
  const locale = useLocale();
  const can = useCan();
  const canEdit = can("customers.edit");

  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    setFilters((f) => ({ ...f, [key]: value }));
  const [target, setTarget] = useState<Customer | "new" | null>(null);
  // Lưu id (không giữ object) để modal ghi chú tự nhận note mới sau revalidate.
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [chatFor, setChatFor] = useState<MessagesCustomer | null>(null); // modal tin SMAX
  const [apptFor, setApptFor] = useState<Customer | null>(null);
  const [createFor, setCreateFor] = useState<string | null>(null); // id khách đang tạo lịch hẹn
  const [page, setPage] = useState(1);

  // Trạng thái (theo locale) cho một value bất kỳ — dùng cả option inactive để hiện dữ
  // liệu cũ; value mất option hiển thị thô, tag xám.
  const tagFor = (kind: EnumKind, value: string | null) => {
    if (!value) return DASH;
    const opt = options.find((o) => o.kind === kind && o.value === value);
    return <StatusTag color={opt?.color} label={opt ? optionLabel(opt, locale) : value} />;
  };

  // Lịch hẹn gần nhất mỗi khách: lịch sắp tới sớm nhất; không có thì lịch đã qua mới nhất.
  const [now] = useState(() => Date.now());
  const nearestAppt = useMemo(() => nearestByCustomer(appointments, now), [appointments, now]);
  // Nhóm dịch vụ: của lịch gần nhất, chưa có thì của khách; không có → "".
  const serviceGroups = (c: Customer) => {
    const a = nearestAppt.get(c.id);
    return groups.label(a?.service_categories.length ? a.service_categories : c.service_categories);
  };
  const apptCount = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of appointments) map.set(a.customer_id, (map.get(a.customer_id) ?? 0) + 1);
    return map;
  }, [appointments]);

  const remindersOf = useMemo(() => {
    const map = new Map<string, Reminder[]>();
    for (const r of reminders ?? []) map.set(r.customer_id, [...(map.get(r.customer_id) ?? []), r]);
    return map;
  }, [reminders]);
  // Lịch hẹn sắp tới của khách (gợi ý giờ nhắc + tin nhắn mẫu).
  const upcomingAppt = (id: string) => {
    const a = nearestAppt.get(id);
    return a && Date.parse(a.scheduled_at) >= now ? a.scheduled_at : undefined;
  };

  const { show: showSheet } = useSheetData();
  // Ẩn sheet cũ: server chỉ gửi khách CRM; gõ tìm (dừng 300 ms) mới hỏi DB khách sheet khớp tên/SĐT.
  // Tải lại khi `loaded` đổi (sửa khách xong refresh) để dòng khách sheet vừa sửa không bị cũ.
  const term = filters.search.trim();
  const [sheetHits, setSheetHits] = useState<{ term: string; rows: Customer[] }>({ term: "", rows: [] });
  useEffect(() => {
    if (showSheet || !term) return;
    let live = true;
    const timer = setTimeout(() => {
      searchSheetCustomers(term).then((rows) => { if (live) setSheetHits({ term, rows }); }, () => {});
    }, 300);
    return () => { live = false; clearTimeout(timer); };
  }, [term, showSheet, loaded]);
  const customers = useMemo(() => {
    const hits = !showSheet && term && sheetHits.term === term ? sheetHits.rows : [];
    if (!hits.length) return loaded;
    // Giữ thứ tự server: mới tạo trước, id làm khoá phụ.
    return [...loaded, ...hits].sort((a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id));
  }, [loaded, sheetHits, showSheet, term]);
  const filtered = useMemo(
    // Khách từ sheet cũ: hiện khi bật "Hiện dữ liệu sheet cũ", hoặc khi tìm theo tên/SĐT (tránh tạo trùng khi khách cũ quay lại).
    () => customers.filter((c) => (!c.sheet_ref || showSheet || filters.search.trim()) && matchesCustomerFilters(c, filters)),
    [customers, filters, showSheet],
  );

  // Popup 360°: Trước/Tiếp theo danh sách đang lọc.
  const c360 = useCustomer360({ ids: filtered.map((c) => c.id), staff });

  // Lọc đổi → về trang 1. Điều chỉnh ngay trong render (không effect).
  const [seenFilters, setSeenFilters] = useState(filters);
  if (seenFilters !== filters) {
    setSeenFilters(filters);
    setPage(1);
  }

  // Option cho Select lọc: active + giá trị hiện tại (kể cả inactive), theo sort_order.
  // Chữ trần — tag màu chỉ ở ô hiển thị trên bảng (`tagFor`).
  const kindOptions = (kind: EnumKind, current?: string | null): SelectOption[] =>
    options
      .filter((o) => o.kind === kind && (o.is_active || o.value === current))
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((o) => ({ value: o.value, label: optionLabel(o, locale) }));

  const columns: TableProps<Customer>["columns"] = [
    {
      title: t("colCreated"),
      key: "created",
      dataIndex: "created_at",
      width: 120,
      render: (v: string) => <DateTimeCell value={v} />,
    },
    {
      title: t("colName"),
      dataIndex: "full_name",
      width: 240,
      render: (_, c) => {
        const svc = serviceGroups(c);
        return (
          // Hover dòng (DataTable `rowClassName="group"`) → hiện nút mở drawer sửa. Cảm ứng: luôn hiện.
          // Cột rộng cố định + tên flex-1 → nút sửa luôn sát mép phải, thẳng hàng giữa các dòng.
          <div className="flex items-center gap-1">
            {/* Gộp Tên + SĐT · Nhóm DV (như bảng Lịch hẹn/Booking); bấm tên → popup hồ sơ 360°. */}
            <NamePhone
              className="flex-1"
              phone={c.phone}
              extra={svc ? <span title={svc}> · {svc}</span> : null}
              title={c.full_name}
              name={
                <button
                  type="button"
                  title={t("openProfile")}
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
                aria-label={t("editTitle")}
                title={t("editTitle")}
                icon={<PanelRightOpen className="size-4" />}
                className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
                onClick={() => setTarget(c)}
              />
            )}
          </div>
        );
      },
    },
    // Tin nhắn: icon mở modal 30 tin SMAX gần nhất (chưa có hội thoại → "—").
    {
      title: t("colMessages"),
      key: "messages",
      width: 90,
      align: "center",
      render: (_, c) =>
        c.thread?.link ? (
          <Button
            type="text"
            size="small"
            onClick={() => setChatFor({ id: c.id, full_name: c.full_name, thread_link: c.thread?.link })}
            aria-label={t("openThread")}
            title={t("openThread")}
            icon={<MessageCircleMore className="size-4" />}
          />
        ) : DASH,
    },
    {
      title: t("colStage"),
      dataIndex: "stage",
      width: 150,
      // Chỉ xem — đổi giai đoạn trong drawer sửa khách.
      render: (_, c) => tagFor("stage", c.stage),
    },
    // Sales Status: Status của lịch gần nhất (cùng lịch với cột Lịch hẹn) — Sales đổi ở trang Lịch hẹn.
    {
      title: t("colSalesStatus"),
      key: "salesStatus",
      width: 150,
      render: (_, c) => {
        const a = nearestAppt.get(c.id);
        return a ? <VisitStatusTag status={a.visit_status} /> : DASH;
      },
    },
    {
      title: t("colDeposit"),
      dataIndex: "deposit_amount",
      width: 140,
      align: "right",
      // Có ảnh xác nhận thanh toán → thumbnail nhỏ cạnh số tiền, bấm mở preview to (antd Image).
      render: (v: number | null, c) =>
        v || c.payment_confirm_url ? (
          <div className="flex items-center justify-end gap-2">
            {c.payment_confirm_url && (
              <Image
                src={c.payment_confirm_url}
                alt={t("paymentConfirm")}
                width={28}
                height={28}
                className="rounded border border-border object-cover"
                onClick={(e) => e.stopPropagation()}
              />
            )}
            {v ? <span className="tabular-nums">{formatRupiah(Number(v))}</span> : null}
          </div>
        ) : DASH,
    },
    {
      title: t("colAppointment"),
      key: "appointment",
      width: 170,
      render: (_, c) => {
        const a = nearestAppt.get(c.id);
        const d = a && dayjs(a.scheduled_at);
        return (
          <div className="flex items-center gap-1">
            {d ? (
              // Đã qua → chữ mờ.
              <span
                title={d.format("DD/MM/YYYY HH:mm")}
                className={cn("tabular-nums", d.valueOf() < now && "text-muted-foreground")}
              >
                {d.format("DD/MM HH:mm")}
              </span>
            ) : can("appointments.edit") && (
              // Chưa có lịch → nút mở drawer tạo lịch hẹn cho khách này.
              <Button
                type="text"
                size="small"
                aria-label={t("addAppointment")}
                title={t("addAppointment")}
                icon={<CalendarPlus className="size-4" />}
                onClick={() => setCreateFor(c.id)}
              />
            )}
            {/* Mở drawer: toàn bộ lịch hẹn + lịch sử thay đổi; badge = số lịch chưa xoá. */}
            <Badge count={apptCount.get(c.id) ?? 0} size="small" overflowCount={99}>
              <Button
                type="text"
                size="small"
                aria-label={t("viewAppointments")}
                title={t("viewAppointments")}
                icon={<History className="size-4" />}
                onClick={() => setApptFor(c)}
              />
            </Badge>
          </div>
        );
      },
    },
    ...(reminders
      ? [
          {
            title: t("colReminder"),
            key: "reminder",
            width: 150,
            // Lịch nhắc chưa xong sớm nhất (chữ đỏ quá hạn / cam hôm nay) + số chưa xong; bấm mở popover tại chỗ.
            render: (_: unknown, c: Customer) => {
              const list = remindersOf.get(c.id) ?? [];
              const next = nextPending(list);
              const pendingCount = list.filter((r) => !r.done_at).length;
              return (
                <CustomerRemindersPopover
                  customer={c}
                  reminders={list}
                  staff={staff}
                  appointmentAt={upcomingAppt(c.id)}
                  now={now}
                  canEdit={canEdit}
                >
                  {next ? (
                    <Badge count={pendingCount > 1 ? pendingCount : 0} size="small">
                      <button
                        type="button"
                        title={t("viewReminders")}
                        className={cn("tabular-nums hover:underline", REMINDER_TONE[reminderState(next, now)])}
                      >
                        {dayjs(next.remind_at).format("DD/MM HH:mm")}
                      </button>
                    </Badge>
                  ) : (
                    <Badge count={list.length} size="small" color="var(--muted-foreground)">
                      <Button
                        type="text"
                        size="small"
                        aria-label={t("viewReminders")}
                        title={t("viewReminders")}
                        icon={<BellPlus className="size-4" />}
                      />
                    </Badge>
                  )}
                </CustomerRemindersPopover>
              );
            },
          },
        ]
      : []),
    {
      title: t("colSource"),
      key: "source",
      width: 170,
      render: (_, c) => <SourceCell customer={c} />,
    },
    ...(
      [
        // Sales, Kỹ thuật viên: ẩn khỏi trang (dữ liệu vẫn giữ; KTV tự điền khi nhận tour).
        ["staff_id", "colStaff"],
      ] as const
    ).map(([field, label]) => ({
      title: t(label),
      key: field,
      width: 160,
      render: (_: unknown, c: Customer) => staffName(staff, c[field]),
    })),
    // Ghi chú: ô chung với Booking / Sales Management — bấm mở lịch sử + thêm ghi chú.
    {
      title: t("colNotes"),
      key: "notes",
      width: 280,
      render: (_, c) => (
        <NoteCell notes={c.notes ?? []} staff={staff} label={t("colNotes")}
          emptyText={canEdit ? `+ ${t("addNote")}` : "—"} onOpen={() => setNotesFor(c.id)} />
      ),
    },
  ];

  // Booking management: Lịch hẹn lên cột đầu, Ngày tạo xuống cuối (sort ổn định giữ thứ tự còn lại).
  const rank = (key: unknown) => (key === "appointment" ? -2 : key === "reminder" ? -1 : key === "created" ? 1 : 0);
  const tableColumns = stages ? [...columns].sort((a, b) => rank(a.key) - rank(b.key)) : columns;

  const editing = target && target !== "new" ? target : null;
  // Số lọc đang bật (khoảng ngày tính 1) — có lọc thì hiện nút "Xoá bộ lọc".
  const activeCount =
    [filters.search, filters.stage, filters.rating, filters.source, filters.staffId, filters.province].filter(Boolean)
      .length + (filters.from || filters.to ? 1 : 0);

  return (
    <Page>
      <PageHeader title={title ?? t("title")} />

      {!stages && (
        <CustomerPipeline
          customers={loaded}
          sheetDays={sheetDays}
          appointments={appointments}
          from={filters.from}
          to={filters.to}
        />
      )}

      {/* Thanh lọc: hiện thẳng mọi bộ lọc (ít trường, không cần gom vào popover). */}
      <PageToolbar>
        {canEdit && (
          <Button type="primary" icon={<UserPlus className="size-4" />} onClick={() => setTarget("new")}>
            {t("create")}
          </Button>
        )}
        <SearchInput
          placeholder={t("searchPlaceholder")}
          value={filters.search}
          onChange={(v) => setFilter("search", v)}
        />
        <ClearableSelect
          className="min-w-36"
          value={filters.stage}
          onChange={(v) => setFilter("stage", v)}
          options={kindOptions("stage").filter((o) => !stages || stages.includes(String(o.value)))}
          placeholder={t("allStage")}
          ariaLabel={t("colStage")}
        />
        <ClearableSelect
          className="min-w-36"
          value={filters.source}
          onChange={(v) => setFilter("source", v)}
          options={SOURCE_OPTIONS}
          placeholder={t("allSource")}
          ariaLabel={t("colSource")}
        />
        <ClearableSelect
          className="min-w-36"
          value={filters.staffId}
          onChange={(v) => setFilter("staffId", v)}
          options={staffOptions(staff)}
          placeholder={t("allStaff")}
          ariaLabel={t("colStaff")}
        />
        <ClearableSelect
          className="min-w-36"
          value={filters.province}
          onChange={(v) => setFilter("province", v)}
          options={PROVINCES}
          placeholder={t("allProvince")}
          ariaLabel={t("province")}
          searchable
        />
        <DateRangePicker
          from={filters.from}
          to={filters.to}
          onChange={(r) => setFilters((f) => ({ ...f, ...r }))}
        />
        <ClearFilters show={activeCount > 0} onClick={() => setFilters(EMPTY_FILTERS)} />
      </PageToolbar>

      <DataTable
        columns={tableColumns}
        dataSource={filtered}
        page={page}
        onPageChange={setPage}
        empty={t("empty")}
        rowClassName="group"
        onChange={c360.onTableChange}
      />
      {c360.modal}
      <MessagesModal customer={chatFor} onClose={() => setChatFor(null)} />

      <CustomerDialog
        open={target !== null}
        editing={editing}
        lockStage={!!stages}
        staff={staff}
        options={options}
        onClose={() => setTarget(null)}
      />

      {/* Ghi chú (icon Info): lịch sử mới nhất trước + ô thêm ghi chú */}
      <CustomerNotesDrawer
        customer={customers.find((c) => c.id === notesFor) ?? null}
        staff={staff}
        onClose={() => setNotesFor(null)}
      />

      <AppointmentHistoryDrawer customer={apptFor} staff={staff} onClose={() => setApptFor(null)} />

      {/* key theo khách: form mới mỗi lần mở (không dính khách/giá trị lần trước). */}
      <CreateAppointmentDrawer
        key={createFor ?? ""}
        open={createFor !== null}
        initialCustomer={createFor ?? ""}
        customers={customers}
        staff={staff}
        onClose={() => setCreateFor(null)}
        onCreated={() => setCreateFor(null)}
      />
    </Page>
  );
}


/**
 * Ô Nguồn (chỉ xem): icon nguồn + số WA nhận tin (WhatsApp) hoặc username IG (Instagram).
 * Khách có kênh thứ hai (`other_channel`, vd IG → WA) → 2 hàng, kênh nhắn trước ở trên.
 */
export function SourceCell({ customer: c }: { customer: Customer }) {
  const o = c.other_channel;
  const rows = [{ source: c.source, wa: waNumber(c.thread?.link), ig: c.instagram_username }];
  if (o && o.source !== c.source) rows.push({ source: o.source, wa: waNumber(o.link), ig: instagramUsername(o.username) });
  return (
    <div className="flex flex-col gap-1">
      {rows.map((r) => (
        <div key={r.source ?? ""} className="flex items-center gap-1.5">
          <SourceIcon source={r.source} />
          {r.wa ? (
            <span className="tabular-nums">{r.wa}</span>
          ) : r.ig ? (
            <a href={`https://www.instagram.com/${r.ig}`} target="_blank" rel="noreferrer" className="truncate">
              {r.ig}
            </a>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/** Ghi chú Telesales của 1 khách (customers.notes) trên drawer ghi chú dùng chung — chỉ thêm, không xoá. */
export function CustomerNotesDrawer({
  customer,
  staff,
  onClose,
}: {
  customer: { id: string; full_name: string; notes?: CustomerNote[] | null } | null;
  staff: StaffRef[];
  onClose: () => void;
}) {
  const canEdit = useCan()("customers.edit");
  return (
    <NotesDrawer
      open={customer !== null}
      notes={customer?.notes ?? []}
      staff={staff}
      onAdd={canEdit && customer ? (input) => addCustomerNote(customer.id, input) : undefined}
      onClose={onClose}
    />
  );
}

type Values = {
  full_name: string;
  phone: string;
  social_name?: string;
  stage: string;
  rating?: string;
  staff_id?: string;
  first_contact?: string;
  payment_confirm_url?: string | null;
  region_code?: string;
  address_detail?: string;
  follow_up_at?: string | null;
  service_categories?: string[];
  potential_status?: string;
  referrer_id?: string | null;
};

export function CustomerDialog({
  open,
  editing,
  lockStage,
  staff,
  options,
  potentialStatus,
  withNotes,
  onClose,
}: {
  open: boolean;
  editing: Customer | null;
  /** Hiện khối Ghi chú Telesales (soạn + lịch sử) cuối drawer khi sửa khách. */
  withNotes?: boolean;
  /** Trang Quản lý khách hàng: thêm ô Trạng thái; chọn "Chuyển đổi đặt lịch" → lưu xong gọi `onConvert` (mở form tạo lịch). */
  potentialStatus?: { label: string; options: SelectOption[]; onConvert: (id: string) => void };
  /** Sửa khách ở trang lọc theo stage → không đổi stage (tạo mới vẫn chọn được). */
  lockStage: boolean;
  staff: Staff[];
  options: EnumOption[];
  onClose: () => void;
}) {
  const groups = useServiceGroups();
  const t = useTranslations("customers");
  const tr = useTranslations("referrals");
  const locale = useLocale();
  const canEdit = useCan()("customers.edit");
  const [form] = Form.useForm<Values>();
  const stage = Form.useWatch("stage", form);
  const [pending, start] = useTransition();
  // Sửa ở trang lọc theo stage (Quản lý khách hàng / Đặt lịch): tên, SĐT, tên MXH, stage chỉ xem
  // (hiện 1 hàng trên tiêu đề) — muốn sửa vào trang Khách hàng.
  const locked = lockStage && !!editing;
  const stageOpt = options.find((o) => o.kind === "stage" && o.value === editing?.stage);

  // Option cho Select trong form: active + giá trị hiện tại (kể cả inactive).
  const selectOptions = (kind: EnumKind, current?: string | null): SelectOption[] =>
    options
      .filter((o) => o.kind === kind && (o.is_active || o.value === current))
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((o) => ({ value: o.value, label: optionLabel(o, locale) }));

  const onFinish = (v: Values) =>
    start(async () => {
      // "Chuyển đổi đặt lịch" không lưu thẳng — giữ trạng thái cũ, tạo lịch hẹn xong mới chuyển.
      const ps = potentialStatus ? v.potential_status || null : undefined;
      const convert = ps === CONVERTED_STATUS;
      const input: CustomerInput = {
        ...(locked
          ? { full_name: editing.full_name, phone: editing.phone, social_name: editing.social_name, stage: editing.stage }
          : { full_name: v.full_name.trim(), phone: formatPhone(v.phone), social_name: v.social_name || null, stage: v.stage }),
        rating: v.rating || null,
        staff_id: v.staff_id || null,
        // Sales đã ẩn khỏi form → giữ nguyên giá trị đang có. Master lấy từ tour.
        sales_id: editing?.sales_id ?? null,
        first_contact: v.first_contact || null,
        // Trang Quản lý khách hàng ẩn ô ảnh cọc → giữ nguyên ảnh đang có.
        payment_confirm_url: potentialStatus ? editing?.payment_confirm_url ?? null : v.payment_confirm_url || null,
        region_code: v.region_code || null,
        address_detail: v.address_detail || null,
        follow_up_at: v.follow_up_at ?? null,
        service_categories: v.service_categories ?? [],
        ...(ps !== undefined && !convert ? { potential_status: ps } : {}),
        referrer_id: v.referrer_id ?? null,
      };
      const res = editing
        ? await updateCustomer(editing.id, input)
        : await createCustomer(input);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(editing ? t("updateOk") : t("createOk"));
      onClose();
      if (convert && editing) potentialStatus?.onConvert(editing.id);
    });

  const required = [{ required: true, whitespace: true, message: t("required") }];

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      pending={pending}
      title={
        locked ? (
          <div className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 truncate">
              {[editing.full_name, editing.phone, editing.social_name !== editing.full_name && editing.social_name]
                .filter(Boolean)
                .join(" · ")}
            </span>
            <StatusTag color={stageOpt?.color} label={stageOpt ? optionLabel(stageOpt, locale) : editing.stage} className="font-normal" />
          </div>
        ) : undefined
      }
      submitText={editing ? t("save") : t("createSubmit")}
      onSubmit={() => form.submit()}
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={onFinish}
        // Chọn stage Liên hệ lại → điền sẵn giờ hiện tại vào Lịch nhắc nếu còn trống.
        onValuesChange={(changed: Partial<Values>) => {
          if (changed.stage && isFollowUpStage(changed.stage) && !form.getFieldValue("follow_up_at")) {
            form.setFieldValue("follow_up_at", nowMinute());
          }
        }}
        initialValues={{
          full_name: editing?.full_name ?? "",
          phone: editing?.phone ?? "",
          social_name: editing?.social_name ?? "",
          stage: editing?.stage ?? "", // khách mới: bắt buộc chọn, không mặc định
          rating: editing?.rating ?? "",
          staff_id: editing?.staff_id ?? "",
          first_contact: editing ? editing.first_contact?.slice(0, 10) ?? "" : dayjs().format("YYYY-MM-DD"), // khách mới: hôm nay
          payment_confirm_url: editing?.payment_confirm_url ?? null,
          region_code: editing?.region_code ?? "",
          address_detail: editing?.address_detail ?? "",
          follow_up_at: editing?.follow_up_at ?? null,
          service_categories: editing?.service_categories ?? [],
          potential_status: editing?.potential_status ?? "",
          referrer_id: editing?.referrer_id ?? null,
        }}
      >
        {locked ? (
          // Giữ field stage (ẩn) để `useWatch("stage")` còn chạy cho Liên hệ lại / nhóm dịch vụ.
          <Form.Item name="stage" hidden>
            <Input />
          </Form.Item>
        ) : (<>
        <Form.Item name="full_name" label={t("colName")} rules={required}>
          <Input />
        </Form.Item>
        <Form.Item
          name="phone"
          label={t("colPhone")}
          rules={[
            // Sửa khách Instagram: được để trống (khách chưa cho SĐT). Tạo tay vẫn bắt buộc.
            ...(phoneOptional(editing?.source) ? [] : required),
            { validator: (_, v?: string) => (!v || isValidPhone(v) ? Promise.resolve() : Promise.reject(new Error(t("phoneInvalid")))) },
          ]}
          normalize={normalizePhone}
        >
          <Input inputMode="tel" autoComplete="off" />
        </Form.Item>
        <Form.Item name="social_name" label={t("socialName")}>
          <Input />
        </Form.Item>
        <Form.Item name="stage" label={t("colStage")} rules={required}>
          <ClearableSelect
            clearable={false}
            placeholder={t("chooseStage")}
            options={selectOptions("stage", editing?.stage).filter(
              (o) => o.value !== SHOW_UP_STAGE || o.value === editing?.stage,
            )}
            ariaLabel={t("colStage")}
          />
        </Form.Item>
        </>)}
        {potentialStatus && (
          <Form.Item name="potential_status" label={potentialStatus.label}>
            <ClearableSelect options={potentialStatus.options} placeholder={t("noneOption")} ariaLabel={potentialStatus.label} />
          </Form.Item>
        )}
        {isFollowUpStage(stage) && (
          <Form.Item name="follow_up_at" label={t("followUpAt")} trigger="onSave"
            rules={[{ required: true, message: t("followUpRequired") }]}>
            <AppointmentDate className="w-full" onSave={() => {}} />
          </Form.Item>
        )}
        <Form.Item name="service_categories" label={t("serviceCategories")} dependencies={["stage"]}
          rules={[{ required: needsServiceGroup(stage), type: "array", min: 1, message: t("serviceGroupRequired") }]}>
          <Select mode="multiple" allowClear placeholder={t("chooseServiceGroup")} options={groups.options} />
        </Form.Item>
        {/* Đánh giá đang ẩn khỏi UI — giữ field ẩn để lưu form không xoá giá trị cũ. */}
        <Form.Item name="rating" hidden>
          <Input />
        </Form.Item>
        <Form.Item name="staff_id" label={t("colStaff")}>
          <ClearableSelect
            options={staffOptions(staff, editing?.staff_id)}
            placeholder={t("noneOption")}
            ariaLabel={t("colStaff")}
          />
        </Form.Item>
        {/* Hoa hồng giới thiệu 5% tiền thực thu mọi thẻ của khách. Khách đã có thẻ → chỉ admin đổi / gỡ (trigger DB). */}
        <Form.Item name="referrer_id" label={tr("referrer")}>
          <ReferrerSelect />
        </Form.Item>
        <Form.Item name="first_contact" label={t("colFirstContact")}>
          <DatePicker placeholder={t("pickDate")} />
        </Form.Item>
        <Form.Item name="region_code" label={t("region")}>
          <RegionSelect provinceLabel={t("province")} cityLabel={t("city")} />
        </Form.Item>
        <Form.Item name="address_detail" label={t("addressDetail")} rules={[{ max: 500 }]}>
          {/* 1 dòng = cao bằng các ô khác; gõ dài tự giãn. */}
          <Input.TextArea autoSize={{ minRows: 1, maxRows: 4 }} />
        </Form.Item>
        {/* Ảnh chuyển khoản cọc: khách tiềm năng chưa đặt lịch → chưa có cọc, ẩn ở trang Quản lý khách hàng. */}
        {!potentialStatus && (
          <Form.Item name="payment_confirm_url" label={t("paymentConfirm")} className="mb-0">
            <ImageUpload paste label={t("uploadImage")} />
          </Form.Item>
        )}
      </Form>
      {/* Ghi chú Telesales: soạn + timeline ngay trong drawer (ngoài Form → lưu ghi chú độc lập với nút Lưu), chỉ thêm không xoá. */}
      {withNotes && editing && (
        <Section title={t("colNotes")} className="mt-6">
          <NotesPanel notes={editing.notes ?? []} staff={staff} autoFocus={false}
            onAdd={canEdit ? (input) => addCustomerNote(editing.id, input) : undefined} />
        </Section>
      )}
    </FormDrawer>
  );
}
