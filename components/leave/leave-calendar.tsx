"use client";

import { useMemo, useState } from "react";
import { Button, Empty, Select } from "antd";
import dayjs from "dayjs";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { UserAvatar, staffLabel, type StaffRef } from "@/components/common/user-avatar";
import { CreateLeaveDrawer, LeaveKindLabel, LeaveRangeText, LeaveStatusTag } from "@/components/leave/leave-shared";
import { Page, PageToolbar } from "@/components/layout/page";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { HOLIDAYS } from "@/lib/holidays";
import { monthWeeks, overlaps, weekLanes, type Placed } from "@/lib/leave";
import { cn } from "@/lib/utils";
import { LEAVE_KIND_COLOR, LEAVE_KINDS, type LeaveRequest } from "@/types/leave";
import { DEPARTMENTS } from "@/types/user";

const MAX_LANES = 3; // số thanh tối đa mỗi tuần (desktop), còn lại gom "+N"
const LANE_H = 24;
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];

type Me = { id: string; reviewer: boolean }; // reviewer: admin / Leader Telesales — xem lý do mọi đơn

/**
 * Lịch nghỉ của nhân viên: lưới tháng (Thứ 2 → CN) — mỗi đơn là 1 thanh liền các ngày: ảnh + tên + chấm màu loại nghỉ
 * (viền đứt = chờ duyệt), ngày lễ số đỏ kèm tên; điện thoại thu thành chấm màu; panel bên phải liệt kê người nghỉ ngày đang chọn. Lọc bộ phận / nhân viên.
 */
export function LeaveCalendar({ rows, staff, today, me }: { rows: LeaveRequest[]; staff: StaffRef[]; today: string; me: Me }) {
  const t = useTranslations();
  const tl = useTranslations("leave");
  const mobile = useIsMobile();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [dept, setDept] = useState<string | undefined>();
  const [user, setUser] = useState<string | undefined>();
  const [creating, setCreating] = useState(false);

  const byId = useMemo(() => new Map(staff.map((s) => [s.id, s])), [staff]);
  const filtered = useMemo(
    () => rows.filter((r) => (!dept || byId.get(r.user_id)?.department === dept) && (!user || r.user_id === user)),
    [rows, byId, dept, user],
  );
  const weeks = useMemo(() => monthWeeks(month), [month]);
  const dayRows = filtered
    .filter((r) => overlaps(r, selected, selected))
    .sort((a, b) => (byId.get(a.user_id)?.user_name ?? "").localeCompare(byId.get(b.user_id)?.user_name ?? ""));
  const holiday = HOLIDAYS[selected];
  const monthStart = `${month}-01`;
  const weekdays = MONDAY_FIRST.map((d) => dayjs().day(d).format(mobile ? "dd" : "ddd"));

  const goMonth = (n: number) => setMonth(dayjs(monthStart).add(n, "month").format("YYYY-MM"));
  const select = (d: string) => {
    setSelected(d);
    if (!d.startsWith(month)) setMonth(d.slice(0, 7));
  };
  const goToday = () => select(today);
  const name = (id: string) => byId.get(id)?.user_name ?? "—";

  return <Page>
    <PageToolbar>
      <Button type="primary" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>{tl("create")}</Button>
      <div className="flex items-center gap-2">
        <Button icon={<ChevronLeft className="size-4" />} aria-label={tl("prevMonth")} onClick={() => goMonth(-1)} />
        <Button icon={<ChevronRight className="size-4" />} aria-label={tl("nextMonth")} onClick={() => goMonth(1)} />
        <Button onClick={goToday}>{tl("today")}</Button>
        <h2 className="ms-2 min-w-36 text-lg max-sm:order-first max-sm:ms-0 max-sm:me-auto max-sm:min-w-0 font-semibold tracking-tight first-letter:uppercase" aria-live="polite">
          {dayjs(monthStart).format("MMMM YYYY")}
        </h2>
      </div>
      <Select allowClear placeholder={tl("allDepartments")} value={dept} onChange={setDept}
        options={DEPARTMENTS.map((d) => ({ value: d, label: t(`users.dept_${d}`) }))} />
      <Select allowClear showSearch={{ optionFilterProp: "title" }} placeholder={tl("allStaff")} value={user} onChange={setUser}
        options={staff.filter((s) => s.status !== "banned" || rows.some((r) => r.user_id === s.id))
          .map((s) => ({ value: s.id, label: staffLabel(s), title: s.user_name }))} />
    </PageToolbar>

    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {LEAVE_KINDS.map((k) => <LeaveKindLabel key={k} kind={k} />)}
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-4 rounded-sm border border-dashed border-muted-foreground" aria-hidden />
        {tl("status_pending")}
      </span>
    </div>

    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="surface overflow-hidden">
        <div className="grid grid-cols-7 border-b border-border bg-muted/40">
          {weekdays.map((w, i) => <div key={i}
            className={cn("px-2 py-2 text-xs font-medium text-muted-foreground first-letter:uppercase", mobile && "text-center",
              i >= 5 && "text-muted-foreground/70")}>{w}</div>)}
        </div>
        {weeks.map((week) => <Week key={week[0]} week={week} rows={filtered} month={month} today={today} selected={selected}
          mobile={mobile} onSelect={select} name={name} avatar={(id) => byId.get(id)?.avatar_url} />)}
      </div>

      <section className="surface flex flex-col gap-3 p-4 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-8rem)] lg:self-start lg:overflow-y-auto">
        <header className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold first-letter:uppercase">{dayjs(selected).format("dddd, DD/MM/YYYY")}</h2>
          <span className="shrink-0 text-sm text-muted-foreground">{tl("offCount", { n: dayRows.length })}</span>
        </header>
        {holiday && <p className="text-sm font-medium text-destructive">
          {holiday.joint && `${tl("holiday_joint")} · `}{tl(`holiday_${holiday.name}`)}
        </p>}
        {dayRows.length ? <ul className="flex flex-col divide-y divide-border">
          {dayRows.map((r) => {
            const p = byId.get(r.user_id);
            return <li key={r.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
              <UserAvatar src={p?.avatar_url} size={36} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{name(r.user_id)}</span>
                  {r.status === "pending" && <LeaveStatusTag status="pending" />}
                </div>
                {p?.department && <span className="text-xs text-muted-foreground">{t(`users.dept_${p.department}`)}</span>}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <LeaveKindLabel kind={r.kind} />
                  <LeaveRangeText r={r} />
                </div>
                {(me.reviewer || r.user_id === me.id) &&
                  <p className="whitespace-pre-wrap break-words text-xs text-muted-foreground">{r.reason}</p>}
              </div>
            </li>;
          })}
        </ul> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={tl("nobodyOff")} />}
      </section>
    </div>

    {creating && <CreateLeaveDrawer onClose={() => setCreating(false)} />}
  </Page>;
}

/** 1 hàng tuần: 7 ô ngày (bấm chọn) + lớp thanh nghỉ phép xếp làn phía trên. */
function Week({ week, rows, month, today, selected, mobile, onSelect, name, avatar }: {
  week: string[];
  rows: LeaveRequest[];
  month: string;
  today: string;
  selected: string;
  mobile: boolean;
  onSelect: (d: string) => void;
  name: (id: string) => string;
  avatar: (id: string) => string | null | undefined;
}) {
  const tl = useTranslations("leave");
  const placed = weekLanes(rows, week);
  const covers = (p: Placed<LeaveRequest>, i: number) => p.col <= i && i < p.col + p.span;
  const hidden = week.map((_, i) => placed.filter((p) => p.lane >= MAX_LANES && covers(p, i)).length);

  return <div className="relative grid grid-cols-7 border-b border-border last:border-b-0">
    {week.map((d, i) => {
      const isToday = d === today;
      const isSelected = d === selected;
      const items = placed.filter((p) => covers(p, i));
      const holiday = HOLIDAYS[d];
      const holidayName = holiday && `${holiday.joint ? `${tl("holiday_joint")} · ` : ""}${tl(`holiday_${holiday.name}`)}`;
      return <button key={d} type="button" onClick={() => onSelect(d)} aria-pressed={isSelected}
        aria-label={`${dayjs(d).format("dddd DD/MM/YYYY")}${holidayName ? ` — ${holidayName}` : ""} — ${tl("offCount", { n: items.length })}`}
        className={cn(
          "flex flex-col gap-1 border-r border-border p-1.5 text-left transition-colors last:border-r-0 hover:bg-muted/60",
          "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
          mobile ? "min-h-14 items-center" : "min-h-36 items-start",
          i >= 5 && "bg-muted/25",
          isSelected && "bg-primary/6 hover:bg-primary/10",
        )}>
        <span className="flex max-w-full items-center gap-1">
          <span className={cn(
            "flex size-6 max-sm:size-7 shrink-0 items-center justify-center rounded-full text-sm tabular-nums",
            holiday && "font-semibold text-destructive",
            !d.startsWith(month) && (holiday ? "text-destructive/50" : "text-muted-foreground/50"),
            isToday && "bg-primary font-semibold text-primary-foreground",
            isSelected && !isToday && "font-semibold text-primary ring-1 ring-primary",
          )}>{Number(d.slice(8))}</span>
          {/* Ô hẹp: ngày nghỉ chung chỉ ghi "Nghỉ chung", tên lễ đầy đủ ở tooltip và panel bên phải. */}
          {!mobile && holiday && <span title={holidayName}
            className={cn("truncate text-xs text-destructive", !d.startsWith(month) && "opacity-50")}>
            {tl(holiday.joint ? "holiday_joint" : `holiday_${holiday.name}`)}
          </span>}
        </span>
        {mobile && items.length > 0 && <span className="flex items-center gap-0.5" aria-hidden>
          {items.slice(0, 3).map((p) => <span key={p.item.id} className="size-1.5 rounded-full"
            style={{ background: LEAVE_KIND_COLOR[p.item.kind], opacity: p.item.status === "pending" ? 0.45 : 1 }} />)}
          {items.length > 3 && <span className="text-[10px] leading-none text-muted-foreground">+{items.length - 3}</span>}
        </span>}
      </button>;
    })}

    {!mobile && <div className="pointer-events-none absolute inset-x-0 top-8 grid grid-cols-7 gap-y-1"
      style={{ gridAutoRows: `${LANE_H}px` }}>
      {placed.filter((p) => p.lane < MAX_LANES).map((p) => {
        const r = p.item;
        const color = LEAVE_KIND_COLOR[r.kind];
        const pending = r.status === "pending";
        return <button key={r.id} type="button" tabIndex={-1}
          title={`${name(r.user_id)} · ${tl(`kind_${r.kind}`)}${pending ? ` · ${tl("status_pending")}` : ""}`}
          onClick={() => onSelect(r.start_date < week[0] ? week[0] : r.start_date)}
          style={{
            gridColumn: `${p.col + 1} / span ${p.span}`,
            gridRow: p.lane + 1,
            background: pending ? "var(--card)" : `color-mix(in oklab, ${color} 12%, var(--card))`,
            border: `1px ${pending ? `dashed ${color}` : "solid transparent"}`,
          }}
          className={cn(
            "pointer-events-auto flex min-w-0 items-center gap-1.5 overflow-hidden px-1.5 text-xs transition-[filter] hover:brightness-95",
            !p.clipStart && "ms-1.5 rounded-s-sm",
            !p.clipEnd && "me-1.5 rounded-e-sm",
          )}>
          <UserAvatar src={avatar(r.user_id)} size={18} />
          <span className="truncate">{name(r.user_id)}</span>
          {r.period !== "full" && <span className="shrink-0 text-muted-foreground">· {tl(`period_${r.period}`)}</span>}
          <span className="ms-auto size-1.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
        </button>;
      })}
      {hidden.map((n, i) => n > 0 && <span key={i} className="px-2 text-xs leading-6 text-muted-foreground"
        style={{ gridColumn: i + 1, gridRow: MAX_LANES + 1 }}>{tl("more", { n })}</span>)}
    </div>}
  </div>;
}
