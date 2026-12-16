"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Image, type TableProps } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import {
  CalendarPlus,
  History,
  MessageCircleMore,
  PanelRightOpen,
  UserPlus,
} from "lucide-react";

import { searchSheetCustomers } from "@/app/(app)/customers/actions";
import { NoteCell } from "@/components/common/notes";
import { CreateAppointmentDrawer } from "@/components/appointments/create-appointment-drawer";
import { VisitStatusTag } from "@/components/appointments/status-tags";
import { CustomerDialog } from "@/components/customers/customer-dialog";
import { CustomerNotesDrawer, SourceCell } from "@/components/customers/customer-cells";
import type { AppointmentStaff } from "@/types/appointment";
import { ClearableSelect, type SelectOption } from "@/components/common/clearable-select";
import { useCan } from "@/components/common/permissions";
import { useSheetData } from "@/components/common/sheet-data";
import { SHEET_ENABLED } from "@/lib/sheet-data";
import { DataTable } from "@/components/common/data-table";
import { MessagesModal, type MessagesCustomer } from "@/components/appointments/messages-modal";
import { useCustomer360 } from "@/components/customers/customer-360/customer-360-modal";
import { NamePhone } from "@/components/common/name-phone";
import { AppointmentHistoryDrawer } from "@/components/customers/appointment-history-drawer";
import { CustomerPipeline, type PipelineAppointment } from "@/components/customers/customer-pipeline";
import { DateRangePicker } from "@/components/common/date-picker";
import { DASH, DateTimeCell, StatusTag } from "@/components/common/cells";
import { ClearFilters, SearchInput } from "@/components/common/filter-controls";
import { SOURCE_OPTIONS } from "@/components/common/source-icon";
import { staffName, staffOptions } from "@/components/common/user-avatar";
import { Page, PageHeader, PageToolbar } from "@/components/layout/page";
import { nearestByCustomer } from "@/lib/appointments";
import { formatRupiah } from "@/lib/currency";
import { PROVINCES } from "@/lib/id-regions";
import { matchesCustomerFilters, optionLabel } from "@/lib/customers";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { Customer, EnumKind, EnumOption } from "@/types/customer";
import { useServiceGroups } from "@/components/common/service-groups";

type Staff = AppointmentStaff;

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
}: {
  customers: Customer[];
  staff: Staff[];
  options: EnumOption[];
  appointments: PipelineAppointment[];
}) {
  const groups = useServiceGroups();
  const t = useTranslations("customers");
  const tc = useTranslations("common");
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

  const { show: showSheet } = useSheetData();
  // Ẩn sheet cũ: server chỉ gửi khách CRM; gõ tìm (dừng 300 ms) mới hỏi DB khách sheet khớp tên/SĐT.
  // Tải lại khi `loaded` đổi (sửa khách xong refresh) để dòng khách sheet vừa sửa không bị cũ.
  const term = filters.search.trim();
  const [sheetHits, setSheetHits] = useState<{ term: string; rows: Customer[] }>({ term: "", rows: [] });
  useEffect(() => {
    if (!SHEET_ENABLED || showSheet || !term) return;
    let live = true;
    const timer = setTimeout(() => {
      searchSheetCustomers(term).then((rows) => { if (live) setSheetHits({ term, rows }); },
        () => { if (live) toast.error(tc("loadFailed")); });
    }, 300);
    return () => { live = false; clearTimeout(timer); };
  }, [term, showSheet, loaded, tc]);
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
  const c360 = useCustomer360({ ids: filtered.map((c) => c.id), staff, fromUrl: true });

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
        c.thread_link ? (
          <Button
            type="text"
            size="small"
            onClick={() => setChatFor({ id: c.id, full_name: c.full_name, thread_link: c.thread_link })}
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

  const editing = target && target !== "new" ? target : null;
  // Số lọc đang bật (khoảng ngày tính 1) — có lọc thì hiện nút "Xoá bộ lọc".
  const activeCount =
    [filters.search, filters.stage, filters.rating, filters.source, filters.staffId, filters.province].filter(Boolean)
      .length + (filters.from || filters.to ? 1 : 0);

  return (
    <Page>
      <PageHeader title={t("title")} />

      <CustomerPipeline
        customers={loaded}
        appointments={appointments}
        from={filters.from}
        to={filters.to}
      />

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
          options={kindOptions("stage")}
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
        columns={columns}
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
