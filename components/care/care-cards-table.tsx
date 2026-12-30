"use client";

import { useState, useTransition } from "react";
import { App, Button, Input, Popover, Select, Tag, Tooltip, type TableProps } from "antd";
import { BellRing, CalendarClock, CalendarDays, CalendarPlus, Check, CheckCheck, Clock, FileText, HeartHandshake, Image as ImageIcon, ListTodo, MessageCircle, TrendingUp, TriangleAlert, Undo2, UserRound, Users, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import dayjs from "dayjs";
import { checkinCare, undoCareCheckin } from "@/app/(app)/care/cards/actions";
import { CreateAppointmentDrawer } from "@/components/appointments/create-appointment-drawer";
import type { AppointmentStaff } from "@/types/appointment";
import { AppDrawer } from "@/components/common/app-drawer";
import { DASH, StatusTag } from "@/components/common/cells";
import { ClearableSelect } from "@/components/common/clearable-select";
import { DateRangePicker } from "@/components/common/date-picker";
import { DataTable } from "@/components/common/data-table";
import { ClearFilters } from "@/components/common/filter-controls";
import { FilterTabs } from "@/components/common/filter-tabs";
import { NamePhone } from "@/components/common/name-phone";
import { useCan } from "@/components/common/permissions";
import { Section } from "@/components/common/section";
import { StatCard } from "@/components/common/stat-card";
import { staffLabel, staffOptions } from "@/components/common/user-avatar";
import { useCustomer360 } from "@/components/customers/customer-360/customer-360-modal";
import { Page, PageHeader, PageToolbar } from "@/components/layout/page";
import { kindText } from "@/components/tour/tour-drawer";
import { careOwnerCookie, ownerToCookie, UNASSIGNED_OWNER, type CareCheckin, type CareCustomer, type CareDeadline, type CareTaskKind, type TourState } from "@/lib/care";
import { C360_OPEN } from "@/lib/customer-360";
import { toast } from "@/lib/toast";
import { latestMaster, type ServiceDetail } from "@/lib/tours";

/** Tour hiển thị (không có tiền): Loại + DV + Master + dự kiến / đã lên lịch. */
export type TourInfo = {
  id: string; state: TourState;
  tour_date: string; tour_time: string | null; service_detail: ServiceDetail | null; service_session: number | null; technician_id: string | null;
  planned: boolean; service: string;
  upsale: boolean; // DV của tour là DV bán thêm vào thẻ có sẵn
};
/** 1 việc CSKH (tính ở server — lib/care.ts careTasks). */
export type CareRow = {
  key: string;
  task: CareTaskKind;
  n: number; // hỏi thăm: số tour chưa hỏi; dặm / kiểm tra: lần
  date: string; // hỏi thăm: ngày tour đã làm gần nhất; liệu trình: hạn
  customer: CareCustomer;
  service: string;
  last: TourInfo; // hỏi thăm: tour đã làm gần nhất; nhắc tour: tour sắp tới; liệu trình: tour mốc
  next: TourInfo | null;
  deadline: CareDeadline | null; // hỏi thăm / nhắc tour: hạn nhắn SMAX; liệu trình: null
};
/** Tin cuối hội thoại SMAX: `out` = Lavian gửi; `by` = nhân viên CRM gửi từ SMAX (null = khách / không rõ). `at` ms. */
export type LastChat = { out: boolean; text: string; at: number; by: string | null; images: number; files: number };
/** Theo khách: thiếu khoá = không có hội thoại SMAX; "empty" = chưa có tin; "error" = không đọc được. */
export type ChatState = LastChat | "empty" | "error";
type Me = { id: string; admin: boolean; canEdit: boolean };

const TYPES = ["all", "aftercare", "reminder", "journey"] as const;
const RANGES = ["todo", "soon", "booked", "done", "all"] as const;
const SOON_DAYS = 7;
const UNASSIGNED = UNASSIGNED_OWNER;
const UNDO_SECONDS = 8;
const STATE_COLOR: Record<TourState, string> = { done: "green", claimed: "blue", pending: "gold", planned: "default" };

/** Số ngày từ `from` tới `to` (YYYY-MM-DD). */
const days = (from: string, to: string) => dayjs(to).diff(dayjs(from), "day");
const ddmm = (d: string) => dayjs(d).format("DD/MM/YYYY");
const isJourney = (k: CareTaskKind) => k === "laser_check" || k === "retouch";
/** 3 nhóm việc — màu + icon + chữ (không chỉ màu): tím = sau tour, xanh dương = trước tour, xanh ngọc = liệu trình. */
type Group = Exclude<(typeof TYPES)[number], "all">;
const groupOf = (k: CareTaskKind): Group => (isJourney(k) ? "journey" : k === "reminder" ? "reminder" : "aftercare");
const GROUP: Record<Group, { color: string; icon: LucideIcon }> = {
  aftercare: { color: "purple", icon: HeartHandshake },
  reminder: { color: "blue", icon: BellRing },
  journey: { color: "cyan", icon: CalendarClock },
};
// Tag có icon: inline-flex + items-center để icon căn giữa theo chữ (không dùng align-[-2px] — lệch khi đổi cỡ chữ).
const TAG_ICON = "inline-flex items-center gap-1";
const tagIcon = (Icon: LucideIcon) => <Icon className="size-3.5 shrink-0" aria-hidden />;
/** SĐT Indonesia 08… → wa.me/628… */
const waLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, "").replace(/^0/, "62")}`;

/**
 * Chăm sóc khách hàng → Thẻ liệu trình (openspec customer-care-cards).
 * - Cần hỏi thăm: khách vừa làm tour (có Master) — phải nhắn trong 48h sau giờ tour (SMAX); ✓ "Đã hỏi thăm" (+ ghi chú CSKH) → hết; có Hoàn tác.
 * - Nhắc trước tour: tour đã chốt lịch trong 7 ngày tới — phải nhắn trước tour 3 ngày (SMAX).
 * - Đến hạn liệu trình: kiểm tra Laser / Dặm — đặt lịch hẹn → "Đã hẹn"; tạo tour kế tiếp → tự hết.
 * 3 nhóm việc phân biệt bằng tag màu + icon + chữ, lọc bằng thanh Loại việc (openspec care-table-clarity).
 * Cột Trạng thái trả lời "đã làm chưa": Đã / Chưa hỏi thăm · Đã / Chưa nhắc · Đã hẹn / Chưa đặt lịch (+ hạn); nút "Hoàn tất" ghi nhận hỏi thăm.
 * Mọi dòng có "Tour tiếp theo" (dự kiến / đã lên lịch). Cột Nhân viên: Telesales · Sales · Master; Telesales mặc định thấy khách của mình; đổi bộ lọc thì nhớ cho lần sau.
 * Cột Liên hệ (cuối): tin cuối hội thoại SMAX — Khách nhắn (nền cam, "Chờ trả lời") hay nhân viên / Lavian nhắn.
 * Bấm tên khách → drawer CSKH: việc + trạng thái, nhân viên phụ trách, lịch trình tour; từ đó mở Hồ sơ 360° nếu có quyền.
 */
export function CareCardsTable({ rows, journeys, chats, checkins, today, now, staff, me, savedOwner }: {
  rows: CareRow[];
  chats: Record<string, ChatState>; // tin cuối hội thoại SMAX theo khách (cột Liên hệ)
  journeys: Record<string, TourInfo[]>; // lịch trình tour theo khách (cũ → mới)
  checkins: CareCheckin[];
  today: string;
  now: number; // giờ server tính hạn (ms)
  staff: AppointmentStaff[];
  me: Me;
  savedOwner: string; // lọc nhân viên lúc mở trang (đã nhớ từ lần trước)
}) {
  const t = useTranslations("care");
  const tt = useTranslations("tour");
  const tc = useTranslations("cards");
  const [type, setType] = useState<(typeof TYPES)[number]>("all");
  const [range, setRange] = useState<(typeof RANGES)[number]>("todo");
  const [owner, setOwnerState] = useState(savedOwner); // "" = tất cả
  // Nhớ lựa chọn cho lần mở sau (server đọc cookie → không nháy danh sách).
  const setOwner = (v: string) => {
    setOwnerState(v);
    document.cookie = `${careOwnerCookie(me.id)}=${ownerToCookie(v)}; path=/; max-age=31536000; samesite=lax`;
  };
  const [dates, setDates] = useState({ from: "", to: "" }); // "" = mọi ngày
  const [page, setPage] = useState(1);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const can = useCan();
  const staffById = new Map(staff.map((s) => [s.id, s]));
  // Khách chưa gán Telesales / Telesales đã nghỉ → "Chưa phân" để leader chia lại.
  const ownerOf = (c: Pick<CareCustomer, "staff_id">) => {
    const s = c.staff_id ? staffById.get(c.staff_id) : undefined;
    return s && s.status !== "banned" ? s.id : UNASSIGNED;
  };
  // Người phụ trách: Telesales (khách) · Sales (khách) · Master (tour thật gần nhất).
  const team = (c: Pick<CareCustomer, "id" | "staff_id" | "sales_id">) =>
    ({ telesales: ownerOf(c), sales: c.sales_id ?? null, master: latestMaster(journeys[c.id] ?? []) });
  // Lọc nhân viên: khớp người ở bất kỳ vai trò nào; "Chưa phân" = chưa có Telesales.
  const mine = (c: Pick<CareCustomer, "id" | "staff_id" | "sales_id">) => {
    if (!owner) return true;
    const m = team(c);
    return owner === UNASSIGNED ? m.telesales === UNASSIGNED : [m.telesales, m.sales, m.master].includes(owner);
  };

  // Nhóm thời hạn của 1 việc: hỏi thăm / nhắc tour chưa nhắn = "Cần làm" (đã nhắn chỉ ở "Tất cả"); liệu trình theo hạn + lịch hẹn.
  const bucket = (r: CareRow): "todo" | "soon" | "booked" | "later" => {
    if (r.deadline) return r.deadline.state === "sent" ? "later" : "todo";
    if (r.customer.next_at) return "booked";
    const d = days(today, r.date);
    return d <= 0 ? "todo" : d <= SOON_DAYS ? "soon" : "later";
  };
  // Lọc ngày: việc theo ngày mốc (ngày tour / ngày đến hạn), lượt hỏi thăm theo ngày hỏi thăm.
  const inDates = (d: string) => !dates.from || (d >= dates.from && d <= (dates.to || dates.from));
  const scoped = rows.filter((r) => mine(r.customer) && inDates(r.date));
  const typed = type === "all" ? scoped : scoped.filter((r) => groupOf(r.task) === type);
  const doneRows = checkins.filter((c) => mine(c.customer) && inDates(dayjs(c.created_at).format("YYYY-MM-DD")));
  // Thống kê theo Loại việc + Nhân viên + Ngày (không theo bộ lọc Thời hạn).
  const sms = (state: CareDeadline["state"]) => typed.filter((r) => r.deadline?.state === state).length;
  const stats = [
    { key: "notSent", value: sms("open"), icon: Clock, tone: "warning" },
    { key: "overdue", value: sms("overdue"), icon: TriangleAlert, tone: "destructive" },
    { key: "sent", value: sms("sent"), icon: CheckCheck, tone: "success" },
    { key: "journeyDue", value: typed.filter((r) => isJourney(r.task) && bucket(r) === "todo").length, icon: CalendarClock, tone: "primary" },
    { key: "checked", value: doneRows.length, icon: HeartHandshake, tone: "primary" },
  ] as const;
  const count = (v: (typeof RANGES)[number]) =>
    v === "done" ? doneRows.length : v === "all" ? typed.length : typed.filter((r) => bucket(r) === v).length;
  const inRange = (r: CareRow) => range === "all" || bucket(r) === range;
  const filtered = typed.filter(inRange);
  // Số đếm trên thanh Loại việc: theo Thời hạn + Nhân viên + Ngày đang chọn.
  const typeCount = (v: (typeof TYPES)[number]) => scoped.filter((r) => inRange(r) && (v === "all" || groupOf(r.task) === v)).length;
  const done = range === "done";
  const c360 = useCustomer360({ ids: done ? doneRows.map((c) => c.customer_id) : filtered.map((r) => r.customer.id), staff });
  // Đặt lịch ngay từ việc liệu trình chưa có lịch hẹn: mở form tạo lịch điền sẵn khách.
  const [bookFor, setBookFor] = useState<CareCustomer | null>(null);
  const canBook = can("appointments.edit");
  const bookButton = (r: CareRow) => canBook && isJourney(r.task) && !r.customer.next_at
    ? <Button size="small" icon={<CalendarPlus className="size-3.5" />} onClick={() => setBookFor(r.customer)}>{t("book")}</Button> : null;
  const can360 = C360_OPEN.some((p) => can(p)); // khớp quyền getCustomer360 (ma trận 360°)

  const customerCell = (c: Pick<CareCustomer, "id" | "full_name" | "phone">) => <NamePhone phone={c.phone} name={
    <button type="button" title={t("openDetail")} aria-label={t("openDetail")} className="font-medium hover:text-primary hover:underline"
      onClick={() => setDrawerId(c.id)}>{c.full_name}</button>} />;
  const roles = (c: Pick<CareCustomer, "id" | "staff_id" | "sales_id">) => {
    const m = team(c);
    return [
      ["telesales", m.telesales === UNASSIGNED ? <span className="text-muted-foreground">{t("unassigned")}</span> : staffLabel(staffById.get(m.telesales), 16)],
      ["sales", m.sales ? staffLabel(staffById.get(m.sales), 16) : DASH],
      ["master", m.master ? staffLabel(staffById.get(m.master), 16) : DASH],
    ] as const;
  };
  // Cột Nhân viên xếp hàng dọc, mỗi người 1 hàng: Telesales / Sales / Master (avatar + tên, vai trò ở tooltip);
  // chưa có Sales / Master thì bỏ, Telesales luôn hiện để thấy "Chưa phân". `hideMaster`: Chi tiết đã hiện Master → không lặp.
  const staffCell = (c: Pick<CareCustomer, "id" | "staff_id" | "sales_id">, hideMaster = false) => <div className="flex min-w-0 flex-col items-start gap-1">
    {roles(c).filter(([role, node]) => role === "telesales" || (node !== DASH && !(hideMaster && role === "master"))).map(([role, node]) =>
      <Tooltip key={role} title={t(`role.${role}`)}><span className="min-w-0 max-w-full">{node}</span></Tooltip>)}
  </div>;
  const chatButton = (c: Pick<CareCustomer, "phone" | "thread_link">) =>
    // Ưu tiên chat SMAX (tin vào lịch sử hội thoại); khách không có hội thoại SMAX → WhatsApp.
    <Button size="small" type="text" target="_blank" rel="noopener noreferrer" href={c.thread_link || waLink(c.phone)}
      aria-label={c.thread_link ? t("chat") : t("whatsapp")} title={c.thread_link ? t("chat") : t("whatsapp")}
      icon={<MessageCircle className="size-4" />} />;
  const ago = (ms: number) => {
    const min = Math.max(0, Math.floor((now - ms) / 60_000));
    return min < 1 ? t("ago.now") : min < 60 ? t("ago.min", { n: min }) : min < 1440 ? t("ago.hour", { n: Math.floor(min / 60) })
      : t("ago.day", { n: Math.floor(min / 1440) });
  };
  // Liên hệ: tin cuối của hội thoại — ai nhắn (Khách / nhân viên / Lavian) + bao lâu + nội dung; khách nhắn cuối = chờ trả lời.
  const lastChat = (c: Pick<CareCustomer, "id" | "phone" | "thread_link">) => {
    const chat = chats[c.id];
    const muted = (text: string) => <span className="text-xs text-muted-foreground">{text}</span>;
    if (!chat || typeof chat === "string") return <div className="flex items-center justify-between gap-2">
      {muted(t(!chat ? "chatNone" : chat === "empty" ? "chatEmpty" : "chatError"))}{chatButton(c)}</div>;
    const waiting = !chat.out;
    const who = chat.out
      ? (chat.by && staffById.get(chat.by) ? staffLabel(staffById.get(chat.by), 16) : <span>{t("fromLavian")}</span>)
      : <span className="inline-flex items-center gap-1 font-medium text-warning"><UserRound className="size-3.5" aria-hidden />{t("fromCustomer")}</span>;
    const body = chat.text || (chat.images ? t("chatImage") : t("chatFile"));
    const MediaIcon = chat.images ? ImageIcon : chat.files ? FileText : null;
    return <div className={`flex items-center gap-1 rounded-md px-2 py-1.5 ${waiting ? "bg-warning/10" : ""}`}>
      <div className="min-w-0 flex-1 leading-tight" title={`${dayjs(chat.at).format("HH:mm DD/MM/YYYY")}\n${chat.text}`}>
        <div className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
          <span className="min-w-0 max-w-32 shrink">{who}</span>
          <span className="shrink-0 tabular-nums">· {ago(chat.at)}</span>
          {waiting ? <span className="shrink-0 font-medium text-warning">· {t("awaitingReply")}</span> : null}
        </div>
        <div className={`mt-1 line-clamp-2 break-words ${chat.out ? "text-muted-foreground" : ""}`}>
          {MediaIcon ? <MediaIcon className="me-1 inline size-3.5 align-[-2px]" aria-hidden /> : null}{body}
        </div>
      </div>
      {chatButton(c)}
    </div>;
  };
  const when = (x: Pick<TourInfo, "tour_date" | "tour_time">) => [ddmm(x.tour_date), x.tour_time].filter(Boolean).join(" ");
  const tourLine = (x: TourInfo) => [when(x), kindText(tt, x) || null, x.service].filter(Boolean).join(" · ");
  const hm = (ms: number) => dayjs(ms).format("HH:mm DD/MM");
  // Trạng thái trả lời "đã làm chưa?": tag (màu + icon + chữ) + dòng hạn. Hỏi thăm / nhắc tour theo tin SMAX; liệu trình theo lịch hẹn.
  // Trạng thái trả lời "đã làm chưa?": tag (màu + icon + chữ) + hạn (bảng: hạn dưới tag Loại việc; drawer: xếp chồng).
  // Hỏi thăm / nhắc tour theo tin SMAX; liệu trình theo lịch hẹn.
  const status = (r: CareRow): { tag: React.ReactNode; due: React.ReactNode } => {
    const tag = (color: string | undefined, Icon: LucideIcon, label: string) => <StatusTag color={color} className={TAG_ICON} label={<>{tagIcon(Icon)}{label}</>} />;
    const text = (node: React.ReactNode, tone = "text-muted-foreground") => <span className={`text-xs tabular-nums ${tone}`}>{node}</span>;
    const d = r.deadline;
    if (d) {
      const care = r.task === "aftercare";
      const hours = Math.ceil((d.due - now) / 3_600_000);
      return {
        tag: d.state === "sent" ? tag("green", CheckCheck, t(care ? "st.cared" : "st.reminded"))
          : d.state === "overdue" ? tag("red", TriangleAlert, t(care ? "st.careOverdue" : "st.remindOverdue"))
          : tag("orange", Clock, t(care ? "st.notCared" : "st.notReminded")),
        due: d.sent != null
          ? text(<>{t("st.sentAt", { time: hm(d.sent) })}{d.sent > d.due ? <span className="text-warning"> · {t("st.late")}</span> : null}</>)
          : text(<>{t("st.due", { time: hm(d.due) })}{d.state === "open"
            ? ` · ${hours < 24 ? t("st.hoursLeft", { n: hours }) : t("st.daysLeft", { n: Math.floor(hours / 24) })}` : null}</>,
          d.state === "overdue" ? "text-destructive" : "text-muted-foreground"),
      };
    }
    if (r.customer.next_at) return { tag: tag("green", CheckCheck, t("booked")),
      due: text(t("st.apptAt", { time: dayjs(r.customer.next_at).format("HH:mm DD/MM") })) };
    const n = days(today, r.date);
    return {
      tag: n < 0 ? tag("red", TriangleAlert, t("overdueDays", { n: -n })) : tag(n <= SOON_DAYS ? "orange" : undefined, Clock, t("st.notBooked")),
      due: text(n === 0 ? t("st.dueToday") : n > 0 ? t("st.dueIn", { n }) : t("st.dueOn", { date: ddmm(r.date) })),
    };
  };
  const masterName = (id: string | null) => (id ? staffById.get(id)?.user_name : null);
  // Nhãn Upsale cạnh dòng tour (cùng kiểu drawer thẻ / Customer 360).
  const upsaleMark = (x: TourInfo) => x.upsale ? <span className="ml-1 inline-flex items-center gap-0.5 font-medium text-success" title={tc("upsaleHint")}>
    · <TrendingUp className="size-3.5" aria-hidden />{tc("upsale")}
  </span> : null;

  // Tag nhóm việc (màu + icon + chữ).
  const groupTag = (k: CareTaskKind) => {
    const g = GROUP[groupOf(k)];
    return <Tag color={g.color} variant="filled" className={`me-0 whitespace-nowrap ${TAG_ICON}`}>{tagIcon(g.icon)}{t(`types.${groupOf(k)}`)}</Tag>;
  };
  const taskTitle = (r: CareRow) => r.task === "aftercare" ? t("taskAftercare")
    : r.task === "reminder" ? t("taskReminder")
    : r.task === "laser_check" ? t("taskCheck", { kind: tt(`detail_${r.last.service_detail ?? "laser"}`) })
    : `${tt("detail_retouch")} ${r.n}`;
  // Dòng chính có động từ + ngày: "Đã làm tour …" / "Tour …" / "Kiểm tra Laser · đến hạn …".
  // Thời gian của việc (cột riêng, như cột Mốc cũ): ngày (+ giờ tour) + nhãn nói rõ là ngày gì.
  const whenTime = (r: CareRow) => (!isJourney(r.task) ? r.last.tour_time : null);
  const whenLabel = (r: CareRow) => t(`whenLabel.${groupOf(r.task)}`);
  const whenCell = (r: CareRow) => <div className="leading-tight tabular-nums">
    {whenTime(r) ? <div className="text-xs text-muted-foreground">{whenTime(r)}</div> : null}
    <div className="font-medium">{ddmm(r.date)}</div>
    <div className="mt-1 text-xs text-muted-foreground">{whenLabel(r)}</div>
  </div>;
  // Chi tiết (không lặp ngày): hỏi thăm / nhắc tour = Loại tour · DV, Master; liệu trình = Kiểm tra / Dặm · DV, tour gần nhất.
  const taskHead = (r: CareRow) => !isJourney(r.task)
    ? [kindText(tt, r.last) || null, r.last.service].filter(Boolean).join(" · ")
    : `${taskTitle(r)} · ${r.service}`;
  // Hỏi thăm / nhắc tour: Master có avatar (cùng kiểu cột Nhân viên).
  const taskLine = (r: CareRow) => {
    const master = r.last.technician_id ? staffById.get(r.last.technician_id) : undefined;
    return isJourney(r.task) ? t("lastTour", { tour: tourLine(r.last) })
      : master ? <span className="inline-flex min-w-0 items-center gap-1.5">{t("role.master")}:{staffLabel(master, 16)}</span> : null;
  };
  const taskDetail = (r: CareRow) => <div className="leading-tight">
    <div className="font-medium tabular-nums">{taskHead(r)}</div>
    <div className="mt-1 flex flex-wrap items-center text-xs text-muted-foreground">{taskLine(r)}{upsaleMark(r.last)}</div>
    {r.task === "aftercare" && r.n > 1 ? <div className="mt-1 text-xs text-muted-foreground">{t("moreTours", { n: r.n - 1 })}</div> : null}
  </div>;

  const taskColumns: TableProps<CareRow>["columns"] = [
    { title: t("when"), width: 130, fixed: "left", render: (_, r) => whenCell(r) },
    { title: t("customer"), width: 190, fixed: "left", render: (_, r) => customerCell(r.customer) },
    // Liên hệ (tin SMAX cuối) ngay cạnh Khách hàng.
    { title: t("contact"), width: 300, render: (_, r) => lastChat(r.customer) },
    // Loại việc (hạn ở dòng dưới tag) · Chi tiết · Trạng thái · Thao tác.
    { title: t("type"), width: 200, render: (_, r) => <div className="flex flex-col items-start gap-1">
      {groupTag(r.task)}{status(r).due}</div> },
    { title: t("detail"), width: 250, render: (_, r) => taskDetail(r) },
    { title: t("status"), width: 160, render: (_, r) => status(r).tag },
    ...(me.canEdit || canBook ? [{ title: t("action"), width: 130, render: (_: unknown, r: CareRow) =>
      me.canEdit && r.task === "aftercare" ? <CheckinButton row={r} /> : bookButton(r) }] : []),
    { title: t("nextTour"), width: 220, render: (_, r) => r.next ? <div className="leading-tight">
      <div className="tabular-nums">{tourLine(r.next)}{upsaleMark(r.next)}</div>
      <div className={`mt-1 text-xs ${r.next.planned ? "text-muted-foreground" : "text-success"}`}>
        {t(r.next.planned ? "planned" : "scheduled")}
      </div>
    </div> : <span className="text-muted-foreground">{t("noNextTour")}</span> },
    // Hỏi thăm / nhắc tour có Master ở Chi tiết → bỏ Master khỏi cột này.
    { title: t("staff"), width: 180, render: (_, r) => staffCell(r.customer, !isJourney(r.task) && !!r.last.technician_id) },
  ];

  const doneColumns: TableProps<CareCheckin>["columns"] = [
    { title: t("checkedAt"), width: 150, fixed: "left", render: (_, c) => <span className="tabular-nums">
      {dayjs(c.created_at).format("DD/MM/YYYY HH:mm")}</span> },
    { title: t("customer"), width: 190, render: (_, c) => customerCell(c.customer) },
    { title: t("contact"), width: 300, render: (_, c) => lastChat({ ...c.customer, id: c.customer_id }) },
    { title: t("checkedBy"), width: 160, render: (_, c) => staffLabel(staffById.get(c.created_by)) },
    { title: t("note"), width: 260, render: (_, c) => c.note
      ? <span className="line-clamp-3 whitespace-pre-line">{c.note}</span> : <span className="text-muted-foreground">—</span> },
    { title: t("staff"), width: 180, render: (_, c) => staffCell(c.customer) },
    ...(me.canEdit ? [{ title: "", width: 120, render: (_: unknown, c: CareCheckin) =>
      c.created_by === me.id || me.admin ? <UndoButton id={c.id} /> : null }] : []),
  ];

  return <Page>
    <PageHeader title={t("title")} />
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
      {stats.map((x) => <StatCard key={x.key} label={t(`stats.${x.key}`)} value={x.value} icon={x.icon} iconTone={x.tone}
        tone={x.key === "overdue" && x.value ? "destructive" : "muted"} />)}
    </div>
    {done ? null : <FilterTabs value={type} ariaLabel={t("type")} onChange={(v) => { setType(v); setPage(1); }}
      items={TYPES.map((v) => ({ value: v, label: t(`types.${v}`), count: typeCount(v) }))} />}
    <PageToolbar>
      <DateRangePicker from={dates.from} to={dates.to} placeholder={t("allDates")} onChange={(r) => { setDates(r); setPage(1); }} />
      <Select value={range} aria-label={t("range")} onChange={(v) => { setRange(v); setPage(1); }}
        options={RANGES.map((v) => ({ value: v, label: `${t(`ranges.${v}`)} (${count(v)})` }))} />
      <ClearableSelect value={owner} ariaLabel={t("staff")} placeholder={t("allStaff")}
        onChange={(v) => { setOwner(v); setPage(1); }}
        options={[...staffOptions(staff, owner), { value: UNASSIGNED, label: t("unassigned") }]} />
      <ClearFilters show={!!owner || type !== "all" || !!dates.from}
        onClick={() => { setOwner(""); setType("all"); setDates({ from: "", to: "" }); setPage(1); }} />
    </PageToolbar>
    {done
      ? <DataTable key="done" columns={doneColumns} dataSource={doneRows} rowKey="id" scroll={{ x: 1360 }} empty={t("doneEmpty")}
        page={page} onPageChange={setPage} />
      : <DataTable key="tasks" columns={taskColumns} dataSource={filtered} rowKey="key" scroll={{ x: 1750 }} empty={t("empty")}
        page={page} onPageChange={setPage} />}
    {drawerId ? careDrawer(drawerId) : null}
    <CreateAppointmentDrawer key={bookFor?.id ?? ""} open={!!bookFor} initialCustomer={bookFor?.id ?? ""}
      customers={bookFor ? [{ ...bookFor, source: null }] : []} staff={staff}
      onClose={() => setBookFor(null)} onCreated={() => setBookFor(null)} />
    {c360.modal}
  </Page>;

  /** Drawer CSKH 1 khách — hàm (không phải component) để dùng chung ô / trạng thái với bảng. */
  function careDrawer(id: string) {
    const tasks = rows.filter((r) => r.customer.id === id);
    const customer: CareCustomer | Omit<CareCustomer, "next_at" | "cared_until"> | undefined =
      tasks[0]?.customer ?? checkins.find((c) => c.customer_id === id)?.customer;
    const journey = journeys[id] ?? [];
    if (!customer) return null;
    return <AppDrawer open onClose={() => setDrawerId(null)} size={560} destroyOnHidden title={customer.full_name}
      footer={can360 ? <div className="flex justify-end">
        <Button icon={<UserRound className="size-4" />} onClick={() => c360.open(id)}>{t("profile360")}</Button>
      </div> : null}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <span className="text-muted-foreground tabular-nums">{customer.phone}</span>
          <div className="rounded-lg border border-border">{lastChat({ ...customer, id })}</div>
        </div>
        {tasks.length ? <Section title={t("tasksNow")} icon={ListTodo}>
          <ul className="flex flex-col gap-3">
            {tasks.map((r) => <li key={r.key} className="flex items-start justify-between gap-3 rounded-lg border border-border p-3">
              <div className="min-w-0">
                {groupTag(r.task)}
                <div className="mt-1.5 text-xs text-muted-foreground tabular-nums">
                  {whenLabel(r)}: <span className="font-medium text-foreground">{[ddmm(r.date), whenTime(r)].filter(Boolean).join(" ")}</span>
                </div>
                <div className="mt-1">{taskDetail(r)}</div>
                {me.canEdit && r.task === "aftercare" ? <div className="mt-2"><CheckinButton row={r} /></div>
                  : <div className="mt-2 empty:hidden">{bookButton(r)}</div>}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">{status(r).tag}{status(r).due}</div>
            </li>)}
          </ul>
        </Section> : null}
        <Section title={t("staff")} icon={Users}>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2">
            {roles(customer).map(([role, node]) => <div key={role} className="contents">
              <dt className="text-muted-foreground">{t(`role.${role}`)}</dt><dd className="min-w-0">{node}</dd>
            </div>)}
          </dl>
        </Section>
        <Section title={t("journey")} icon={CalendarDays}
          extra={<span className="text-xs text-muted-foreground tabular-nums">{t("journeyDone", { done: journey.filter((x) => x.state === "done").length, total: journey.length })}</span>}>
          {journey.length ? <ol className="flex flex-col">
            {journey.map((x) => <li key={x.id} className="flex items-start justify-between gap-3 border-b border-border py-2 last:border-b-0">
              <div className="min-w-0 leading-tight">
                <div className="font-medium tabular-nums">{[when(x), kindText(tt, x) || null].filter(Boolean).join(" · ")}</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {[x.service, masterName(x.technician_id)].filter(Boolean).join(" · ")}{upsaleMark(x)}
                </div>
              </div>
              <StatusTag color={STATE_COLOR[x.state]} label={t(`tourState.${x.state}`)} />
            </li>)}
          </ol> : <p className="text-muted-foreground">{t("noJourney")}</p>}
        </Section>
      </div>
    </AppDrawer>;
  }
}

/**
 * "Đã hỏi thăm": Popover ghi chú tuỳ chọn → lưu ngay (không hỏi "chắc chưa?"), thông báo có nút Hoàn tác trong vài giây;
 * hoàn tác muộn hơn ở bộ lọc "Đã hỏi thăm".
 */
function CheckinButton({ row }: { row: CareRow }) {
  const t = useTranslations("care");
  const { message } = App.useApp();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const save = () => start(async () => {
    const result = await checkinCare({ customerId: row.customer.id, coveredUntil: row.date, note });
    if (result.error !== undefined) { toast.error(result.error); return; }
    setOpen(false);
    setNote("");
    const key = `care-undo:${result.id}`;
    void message.open({ key, type: "success", duration: UNDO_SECONDS, content: <span className="inline-flex items-center gap-2">
      {t("checkedIn", { name: row.customer.full_name })}
      <Button size="small" type="link" className="px-1!" onClick={async () => {
        message.destroy(key);
        const undo = await undoCareCheckin(result.id);
        if (undo.error !== undefined) toast.error(undo.error); else toast.success(t("undone"));
      }}>{t("undo")}</Button>
    </span> });
  });
  return <Popover trigger="click" placement="leftTop" open={open} onOpenChange={setOpen} title={t("checkinTitle")}
    content={<div className="flex w-72 flex-col gap-3">
      <Input.TextArea value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("notePlaceholder")} aria-label={t("note")}
        autoSize={{ minRows: 3, maxRows: 6 }} maxLength={2000} autoFocus
        onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save(); }} />
      <p className="text-xs text-muted-foreground">{t("noteHint")}</p>
      <div className="flex justify-end gap-2">
        <Button onClick={() => setOpen(false)} disabled={pending}>{t("cancel")}</Button>
        <Button type="primary" loading={pending} onClick={save} icon={<Check className="size-4" />}>{t("save")}</Button>
      </div>
    </div>}>
    <Button size="small" title={t("checkinHint")} icon={<Check className="size-4" />}>{t("checkin")}</Button>
  </Popover>;
}

function UndoButton({ id }: { id: string }) {
  const t = useTranslations("care");
  const [pending, start] = useTransition();
  return <Button loading={pending} icon={<Undo2 className="size-4" />} onClick={() => start(async () => {
    const result = await undoCareCheckin(id);
    if (result.error !== undefined) toast.error(result.error); else toast.success(t("undone"));
  })}>{t("undo")}</Button>;
}
