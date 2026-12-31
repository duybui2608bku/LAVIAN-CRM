"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button, Segmented, type TableProps } from "antd";
import { useLocale, useTranslations } from "next-intl";
import { CalendarCheck, CircleAlert, MessageCircleMore, PanelRightOpen, PhoneCall, Users } from "lucide-react";

import { CreateAppointmentDrawer } from "@/components/appointments/create-appointment-drawer";
import type { AppointmentStaff } from "@/types/appointment";
import { ClearableSelect } from "@/components/common/clearable-select";
import { DataTable } from "@/components/common/data-table";
import { MessagesModal, type MessagesCustomer } from "@/components/appointments/messages-modal";
import { useCustomer360 } from "@/components/customers/customer-360/customer-360-modal";
import { DASH, DateTimeCell, StatusTag } from "@/components/common/cells";
import { DateRangePicker } from "@/components/common/date-picker";
import { ClearFilters, SearchInput } from "@/components/common/filter-controls";
import { FilterTabs } from "@/components/common/filter-tabs";
import { useCan } from "@/components/common/permissions";
import { NamePhone } from "@/components/common/name-phone";
import { StatCard } from "@/components/common/stat-card";
import { staffName, staffOptions } from "@/components/common/user-avatar";
import { NoteCell } from "@/components/common/notes";
import { CustomerDialog } from "@/components/customers/customer-dialog";
import { CustomerNotesDrawer, SourceCell } from "@/components/customers/customer-cells";
import { PotentialTabs } from "@/components/customers/potential-tabs";
import { Page, PageHeader, PageToolbar } from "@/components/layout/page";
import { CONVERTED_STATUS } from "@/lib/customer-options";
import { matchesNameOrPhone, optionLabel } from "@/lib/customers";
import { rangeOf } from "@/lib/date-presets";
import { dayInRange } from "@/lib/kpi";
import { reminderState } from "@/lib/reminders";
import { cn } from "@/lib/utils";
import type { Customer, EnumOption } from "@/types/customer";
import { useServiceGroups } from "@/components/common/service-groups";

type Tab = "all" | "overdue" | "today" | "upcoming";
type DateField = "follow_up_at" | "created_at";

const NO_RANGE = { from: "", to: "" };

/** Hạn liên hệ lại tô màu ô ngày: quá hạn đỏ, hôm nay cam. */
const FOLLOW_UP_TONE: Partial<Record<Exclude<Tab, "all">, string>> = {
  overdue: "text-destructive",
  today: "text-warning",
};

/** Mốc liên hệ lại so với `now`: quá hạn (đã qua) / hôm nay (còn trong ngày) / sắp tới; chưa đặt → null. */
const followUpState = (at: string | null | undefined, now: number) =>
  at ? (reminderState({ remind_at: at, done_at: null }, now) as Exclude<Tab, "all">) : null;

export function PotentialManager({
  customers,
  staff,
  options,
  convertedToday,
}: {
  customers: Customer[];
  staff: AppointmentStaff[];
  options: EnumOption[];
  convertedToday: number;
}) {
  const groups = useServiceGroups();
  const t = useTranslations("potential");
  const tc = useTranslations("customers");
  const locale = useLocale();
  const can = useCan();
  const canEdit = can("customers.edit");
  const canBook = can("appointments.edit");

  const [search, setSearch] = useState("");
  const params = useSearchParams();
  const fromTodo = params.get("todo") === "followUp"; // mở từ Việc cần làm ở tab KPI
  const [staffId, setStaffId] = useState((fromTodo && params.get("staff")) || "");
  const [status, setStatus] = useState("");
  const [dateBy, setDateBy] = useState<DateField>("follow_up_at"); // khoảng ngày lọc theo cột nào
  const [range, setRange] = useState(() => (fromTodo ? rangeOf(params) : NO_RANGE));
  const [tab, setTab] = useState<Tab>(fromTodo ? "overdue" : "all");
  const [page, setPage] = useState(1);
  const [editFor, setEditFor] = useState<string | null>(null); // drawer sửa khách
  const [chatFor, setChatFor] = useState<MessagesCustomer | null>(null); // modal tin SMAX
  const [convertFor, setConvertFor] = useState<string | null>(null);
  const [notesFor, setNotesFor] = useState<string | null>(null); // drawer ghi chú (id → nhận note mới sau revalidate)
  const [now] = useState(() => Date.now());

  const rows = customers;

  // Option select = chữ trần; tag màu chỉ ở ô hiển thị trên bảng.
  const statusDefs = options.filter((o) => o.kind === "potential_status");
  const statusOptions = statusDefs.map((o) => ({ value: o.value, label: optionLabel(o, locale) }));
  const statusTag = (v: string | null | undefined) => {
    const o = statusDefs.find((x) => x.value === v);
    return o ? <StatusTag label={optionLabel(o, locale)} color={o.color} /> : DASH;
  };
  // Trang gộp 2 stage: khách Cân nhắc ghi chữ nhạt để phân biệt với Tiềm năng.
  const considerOpt = options.find((o) => o.kind === "stage" && o.value === "consider");

  // Card số liệu tính trên toàn bộ khách tiềm năng (không theo bộ lọc).
  const counts = useMemo(() => {
    const c = { overdue: 0, today: 0 };
    for (const r of rows) {
      const s = followUpState(r.follow_up_at, now);
      if (s === "overdue" || s === "today") c[s]++;
    }
    return c;
  }, [rows, now]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows
      .filter(
        (c) =>
          (!q || matchesNameOrPhone(c.full_name, c.phone, q) || c.notes?.some((n) => n.text.toLowerCase().includes(q))) &&
          (!staffId || c.staff_id === staffId) &&
          (!status || c.potential_status === status) &&
          dayInRange(c[dateBy], range.from, range.to) &&
          (tab === "all" || followUpState(c.follow_up_at, now) === tab),
      )
      // Hẹn sớm nhất lên đầu; chưa đặt hẹn xuống cuối (giữ thứ tự mới tạo trước).
      .sort((a, b) => (a.follow_up_at ? Date.parse(a.follow_up_at) : Infinity) - (b.follow_up_at ? Date.parse(b.follow_up_at) : Infinity));
  }, [rows, search, staffId, status, dateBy, range, tab, now]);

  // Lọc đổi → về trang 1 (điều chỉnh ngay trong render, không effect).
  const filterKey = `${search}|${staffId}|${status}|${dateBy}|${range.from}|${range.to}|${tab}`;
  const [seenKey, setSeenKey] = useState(filterKey);
  if (seenKey !== filterKey) {
    setSeenKey(filterKey);
    setPage(1);
  }

  // Popup 360°: Trước/Tiếp theo danh sách đang lọc.
  const c360 = useCustomer360({ ids: filtered.map((c) => c.id), staff, fromUrl: true });

  const columns: TableProps<Customer>["columns"] = [
    // Danh sách việc liên hệ lại (đã sắp theo giờ hẹn) → cột đầu. Chỉ xem; sửa trong drawer.
    {
      title: t("colFollowUp"),
      key: "followUp",
      width: 120,
      render: (_, c) => {
        const s = followUpState(c.follow_up_at, now);
        return <DateTimeCell value={c.follow_up_at} className={cn(s && FOLLOW_UP_TONE[s])} />;
      },
    },
    {
      title: t("colCustomer"),
      key: "customer",
      width: 240,
      render: (_, c) => {
        // Nhóm dịch vụ của khách nối sau SĐT (như bảng Lịch hẹn/Booking); không có → chỉ SĐT.
        const svc = groups.label(c.service_categories);
        return (
          // Cột rộng cố định + tên flex-1 → icon mở drawer luôn sát mép phải, thẳng hàng giữa các dòng.
          <div className="flex items-center gap-1">
            {/* Bấm tên → popup hồ sơ 360° (hội thoại SMAX mở bằng icon tin nhắn). */}
            <NamePhone
              className="flex-1"
              phone={c.phone}
              extra={svc ? <span title={svc}>{c.phone ? " · " : ""}{svc}</span> : null}
              title={c.full_name}
              name={
                <button
                  type="button"
                  title={tc("openProfile")}
                  onClick={() => c360.open(c.id)}
                  className="max-w-full truncate text-start font-medium hover:text-primary hover:underline"
                >
                  {c.full_name}
                </button>
              }
            />
            {/* Hover dòng → hiện nút mở drawer sửa (dòng bảng có class `group`). Cảm ứng: luôn hiện. */}
            {canEdit && (
              <Button
                type="text"
                size="small"
                aria-label={tc("editTitle")}
                title={tc("editTitle")}
                icon={<PanelRightOpen className="size-4" />}
                className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
                onClick={() => setEditFor(c.id)}
              />
            )}
          </div>
        );
      },
    },
    // Tin nhắn: icon mở modal 30 tin SMAX gần nhất (chưa có hội thoại → "—").
    {
      title: tc("colMessages"),
      key: "messages",
      width: 90,
      align: "center",
      render: (_, c) =>
        c.thread_link ? (
          <Button
            type="text"
            size="small"
            onClick={() => setChatFor({ id: c.id, full_name: c.full_name, thread_link: c.thread_link })}
            aria-label={tc("openThread")}
            title={tc("openThread")}
            icon={<MessageCircleMore className="size-4" />}
          />
        ) : DASH,
    },
    {
      title: t("colStatus"),
      key: "status",
      width: 190,
      // Chỉ xem — đổi trạng thái (kể cả Chuyển đổi đặt lịch) trong drawer sửa khách.
      // Khách Cân nhắc: thêm tag Cân nhắc; chưa chọn Trạng thái thì chỉ hiện tag này, không hiện "—".
      render: (_, c) =>
        c.stage === "consider" && considerOpt ? (
          <span className="inline-flex items-center gap-1">
            {c.potential_status ? statusTag(c.potential_status) : null}
            <StatusTag label={optionLabel(considerOpt, locale)} color={considerOpt.color} />
          </span>
        ) : (
          statusTag(c.potential_status)
        ),
    },
    {
      title: t("colTele"),
      key: "staff",
      width: 160,
      render: (_, c) => staffName(staff, c.staff_id),
    },
    { title: tc("colSource"), key: "source", width: 160, render: (_, c) => <SourceCell customer={c} /> },
    {
      title: tc("colCreated"),
      key: "created",
      dataIndex: "created_at",
      width: 120,
      render: (v: string) => <DateTimeCell value={v} />,
    },
    // Ghi chú: ô chung với Khách hàng / Booking (ghi chú cuối · người ghi · ngày giờ · +N) — bấm mở drawer ghi chú.
    // Drawer sửa khách vẫn có khối ghi chú (`withNotes`).
    {
      title: tc("colNotes"),
      key: "notes",
      width: 280,
      render: (_, c) => (
        <NoteCell notes={c.notes ?? []} staff={staff} label={tc("colNotes")}
          emptyText={canEdit ? `+ ${tc("addNote")}` : "—"} onOpen={() => setNotesFor(c.id)} />
      ),
    },
  ];

  const activeFilters = [search, staffId, status, range.from || range.to].filter(Boolean).length;

  return (
    <Page>
      <PageHeader title={t("title")} />
      <PotentialTabs active="list" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t("kpiTotal")} value={rows.length} icon={Users} />
        <StatCard label={t("kpiOverdue")} value={counts.overdue} tone={counts.overdue ? "destructive" : "muted"} icon={CircleAlert} iconTone="destructive" />
        <StatCard label={t("kpiToday")} value={counts.today} icon={PhoneCall} />
        <StatCard label={t("kpiConverted")} value={convertedToday} icon={CalendarCheck} iconTone="success" />
      </div>

      <FilterTabs<Tab> value={tab} onChange={setTab}
        items={(["all", "overdue", "today", "upcoming"] as const).map((k) => ({ value: k, label: t(`tab.${k}`) }))} />
      <PageToolbar>
        <Segmented<DateField>
          aria-label={t("dateBy")}
          value={dateBy}
          onChange={setDateBy}
          options={[{ value: "follow_up_at", label: t("byFollowUp") }, { value: "created_at", label: tc("colCreated") }]}
        />
        <DateRangePicker from={range.from} to={range.to} onChange={setRange} />
        <SearchInput placeholder={t("searchPlaceholder")} value={search} onChange={setSearch} />
        <ClearableSelect
          value={status}
          onChange={setStatus}
          options={statusOptions}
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
            setSearch("");
            setStaffId("");
            setStatus("");
            setRange(NO_RANGE);
          }}
        />
      </PageToolbar>

      <DataTable columns={columns} dataSource={filtered} page={page} onPageChange={setPage} empty={t("empty")}
        rowClassName="group" onChange={c360.onTableChange} />
      {c360.modal}
      <MessagesModal customer={chatFor} onClose={() => setChatFor(null)} />
      <CustomerNotesDrawer
        customer={rows.find((c) => c.id === notesFor) ?? null}
        staff={staff}
        onClose={() => setNotesFor(null)}
      />

      {/* Sửa khách (Trạng thái, Telesales, Liên hệ lại lúc…): trang lọc theo stage → khoá stage như Booking Management. */}
      <CustomerDialog
        open={editFor !== null}
        editing={rows.find((c) => c.id === editFor) ?? null}
        lockStage
        withNotes
        staff={staff}
        options={options}
        // "Chuyển đổi đặt lịch" chỉ hiện khi được tạo lịch hẹn — chọn thì lưu xong mở form tạo lịch.
        potentialStatus={{
          label: t("colStatus"),
          options: statusOptions.filter((o) => o.value !== CONVERTED_STATUS || canBook),
          onConvert: setConvertFor,
        }}
        onClose={() => setEditFor(null)}
      />

      {/* Chuyển đổi đặt lịch: tạo lịch hẹn xong DB tự chuyển khách sang Đã đặt lịch; đóng form = không đổi gì. */}
      <CreateAppointmentDrawer
        key={convertFor ?? ""}
        open={convertFor !== null}
        initialCustomer={convertFor ?? ""}
        customers={rows}
        staff={staff}
        onClose={() => setConvertFor(null)}
        onCreated={() => setConvertFor(null)}
      />
    </Page>
  );
}
