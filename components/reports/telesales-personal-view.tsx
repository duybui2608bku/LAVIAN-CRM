"use client";

import * as React from "react";
import Link from "next/link";
import { Alert, Table, Tooltip, type TableProps } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeftRight, Bookmark, CalendarCheck, CalendarDays, ChartColumn, ClipboardList, Clock, CreditCard, Gauge, Inbox, ListTodo, MessageSquareText, ShoppingBag, Star, UserCheck, X } from "lucide-react";

import { getPersonalData, type PersonalData } from "@/app/(app)/customers/performance/actions";
import type { TelesalesChannelsResponse } from "@/app/api/telesales-channels/route";
import { DASH, DateTimeCell } from "@/components/common/cells";
import { ClearableSelect } from "@/components/common/clearable-select";
import { DataTable } from "@/components/common/data-table";
import { FilterTabs } from "@/components/common/filter-tabs";
import { NamePhone } from "@/components/common/name-phone";
import { Section } from "@/components/common/section";
import { StatCard } from "@/components/common/stat-card";
import { staffLabel, staffName, type StaffRef } from "@/components/common/user-avatar";
import { useMounted } from "@/hooks/use-mounted";
import { ChannelTable } from "@/components/customers/smax-report-tables";
import { ReportToolbar } from "@/components/reports/report-toolbar";
import { DayBarChart } from "@/components/reports/telesales-charts";
import { Productivity, VisitReport } from "@/components/reports/telesales-personal-parts";
import type { DateRange } from "@/lib/date-presets";
import { vnDay } from "@/lib/kpi";
import { formatPct } from "@/lib/percent";
import { ratio } from "@/lib/reports";
import { potentialOf, sumChannels } from "@/lib/smax-inbox";
import { OUTCOMES, TODO_KINDS, type PersonalDay, type PersonalStats, type Todo, type TodoKind } from "@/lib/telesales-personal";
import { cn } from "@/lib/utils";

/** Giữ chỗ dòng gợi ý khi chưa có số: SMAX về sau không làm ô nhảy chiều cao. */
const BLANK = "\u00a0";

/** Khách mới SMAX của kỳ và người đang xem; null = đang tải. Gọi riêng vì SMAX mất vài giây, `reloads` tăng = bấm Tải lại. */
function useChannels({ from, to }: DateRange, staff: string, reloads: number): TelesalesChannelsResponse | null {
  const query = new URLSearchParams({ from, to, staff }).toString();
  const key = `${query}|${reloads}`;
  const [state, setState] = React.useState<{ key: string; res: TelesalesChannelsResponse } | null>(null);
  React.useEffect(() => {
    let live = true;
    void fetchChannels(query).then((res) => { if (live) setState({ key, res }); });
    return () => { live = false; };
  }, [query, key]);
  return state?.key === key ? state.res : null;
}

const fetchChannels = (query: string): Promise<TelesalesChannelsResponse> =>
  fetch(`/api/telesales-channels?${query}`, { cache: "no-store" })
    .then(async (r) => ((await r.json().catch(() => null)) as TelesalesChannelsResponse | null) ?? { data: null, error: `HTTP ${r.status}` })
    .catch((e: Error) => ({ data: null, error: e.message }));

/** Hiệu suất cá nhân của Telesales. `staff` null = chỉ xem số của mình (server khoá); có danh sách = chọn từng người, bỏ trống là cả đội. */
export function TelesalesPersonalView({ staff, initialStaff, initialRange, initial }: {
  staff: StaffRef[] | null;
  initialStaff: string;
  initialRange: DateRange;
  /** Số liệu của `initialRange` + `initialStaff`, tải sẵn ở server. */
  initial: PersonalData;
}) {
  const t = useTranslations("performance");
  const tt = useTranslations("telesales");
  const locale = useLocale();
  const [range, setRange] = React.useState(initialRange);
  const [staffId, setStaffId] = React.useState(initialStaff);

  const [result, setResult] = React.useState(initial);
  const [reloads, setReloads] = React.useState(0);
  // Không dùng useTransition: React gộp các lượt chờ, số của DB về rồi mà trang vẫn mờ tới khi SMAX xong.
  const [pending, setPending] = React.useState(false);
  const requestId = React.useRef(0);
  const channels = useChannels(range, staffId, reloads);
  const smax = pending ? null : channels; // không ghép số SMAX mới với số DB của kỳ / người cũ

  const load = async (nextRange: DateRange, nextStaff: string) => {
    const current = ++requestId.current;
    setRange(nextRange);
    setStaffId(nextStaff);
    setPending(true);
    const next = await getPersonalData(nextRange.from, nextRange.to, nextStaff || null)
      .catch((e: Error): PersonalData => ({ report: null, todos: null, fakes: null, error: e.message }));
    if (current !== requestId.current) return; // đã chọn kỳ / người khác
    setResult(next);
    setPending(false);
  };

  const num = (v: number) => v.toLocaleString(locale);
  const pct = (v: number | null) => (v == null ? "—" : formatPct(v, locale));
  const data = result.report;
  const cur = data?.cur;
  const inbox = smax?.data ? sumChannels(smax.data) : null;
  const messages = inbox?.conversations ?? null;
  const potential = inbox ? potentialOf(inbox) : null;

  const count = (v: number | null | undefined) => (v == null ? "—" : num(v));
  /** Dòng tỉ lệ dưới số, vd "20% tin nhắn"; chưa có mẫu số thì bỏ trống. */
  const share = (key: "ofMessages" | "ofBookings" | "ofScheduled" | "ofArrived", v?: number | null, of?: number | null) => {
    const r = ratio(v ?? null, of ?? null);
    return r == null ? null : t(key, { pct: pct(r) });
  };
  const fromSmax = (v: number | null) =>
    v == null ? <Tooltip title={smax?.error ?? tt("noTag")}><span className="cursor-help">—</span></Tooltip> : num(v);

  return (
    <>
      <ReportToolbar range={range} onRangeChange={(r) => load(r, staffId)} pending={pending || !smax}
        onReload={() => { setReloads((n) => n + 1); void load(range, staffId); }}>
        {staff ? (
          <ClearableSelect value={staffId} onChange={(id) => load(range, id)} placeholder={t("team")} ariaLabel={tt("col.staff")} searchable="title"
            className="min-w-44 max-sm:order-last max-sm:w-full"
            options={staff.map((s) => ({ value: s.id, title: s.user_name, label: staffLabel(s) }))} />
        ) : null}
      </ReportToolbar>

      {result.error ? <Alert type="error" showIcon title={result.error} /> : null}

      <div className={cn("fade-load flex flex-col gap-4", pending && "is-loading")}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5 compact:gap-2">
          <StatCard label={t("messages")} icon={MessageSquareText} iconTone="info" loading={!smax} value={fromSmax(messages)}
            hint={smax?.data ? `${num(smax.data.ig.conversations)} Instagram · ${num(smax.data.wa.conversations)} WhatsApp` : BLANK} />
          <StatCard label={t("potential")} icon={Star} loading={!smax} value={fromSmax(potential)} hint={share("ofMessages", potential, messages) ?? BLANK} />
          <StatCard label={tt("card.bookings")} icon={Bookmark} value={count(cur?.bookings)} hint={share("ofMessages", cur?.bookings, messages) ?? BLANK} />
          <StatCard label={t("deposits")} icon={CreditCard} iconTone="success" value={count(cur?.deposits)} hint={share("ofBookings", cur?.deposits, cur?.bookings) ?? BLANK} />
          <StatCard label={t("scheduled")} icon={CalendarDays} iconTone="info" value={count(cur?.scheduled)}
            hint={cur ? t("confirmSplit", { yes: num(cur.confirmed), no: num(cur.scheduled - cur.confirmed) }) : BLANK} />
          <StatCard label={t("outcome.arrived")} icon={UserCheck} iconTone="success" value={count(cur?.arrived)} hint={cur ? t("sameDay", { n: num(cur.sameDay) }) : BLANK} />
          <StatCard label={t("bought")} icon={ShoppingBag} iconTone="success" value={count(cur?.bought)} hint={share("ofArrived", cur?.bought, cur?.arrived) ?? BLANK} />
          <StatCard label={t("outcome.rescheduled")} icon={ArrowLeftRight} iconTone="warning" value={count(cur?.rescheduled)} hint={share("ofScheduled", cur?.rescheduled, cur?.scheduled) ?? BLANK} />
          <StatCard label={t("outcome.cancelled")} icon={X} iconTone="destructive" value={count(cur?.cancelled)} hint={share("ofScheduled", cur?.cancelled, cur?.scheduled) ?? BLANK} />
          <StatCard label={t("notArrived")} icon={Clock} value={count(cur ? cur.upcoming + cur.overdue : null)}
            hint={cur ? t("notArrivedSplit", { upcoming: num(cur.upcoming), overdue: num(cur.overdue) }) : BLANK} />
        </div>
      </div>

      <TodoSection todos={result.todos} loading={pending} staff={staffId ? null : staff} />

      <div className={cn("fade-load flex flex-col gap-4", pending && "is-loading")}>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <Section className="surface p-4" icon={ChartColumn} title={t("byDay")}>
            {data ? (
              <DayBarChart ariaLabel={t("byDay")} labels={data.days.map((d) => dayjs(d.date).format("DD/MM"))}
                series={[
                  { label: tt("card.bookings"), data: data.days.map((d) => d.bookings) },
                  { label: t("outcome.arrived"), data: data.days.map((d) => d.arrived) },
                ]} />
            ) : <div className="h-64 rounded-lg bg-muted/60" />}
          </Section>
          <Section className="surface p-4" icon={Gauge} title={t("productivity")}>
            <Productivity reply={smax?.reply ?? null} replyLoading={!smax} fakes={result.fakes} canCheck={Boolean(staff)} num={num} pct={pct}
              late={result.todos?.filter((x) => x.kind === "followUp" && vnDay(x.at) >= range.from && vnDay(x.at) <= range.to).length ?? null} />
          </Section>
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <Section className="surface p-4" icon={Inbox} title={t("channels")}>
            {smax && !smax.data
              ? <Alert type={smax.error ? "warning" : "info"} showIcon title={smax.error ? tt("smaxUnavailable") : tt("noTag")} description={smax.error} />
              : <ChannelTable scope={smax?.data ?? null} channel="" loading={!smax} />}
          </Section>
          <Section className="surface p-4" icon={ClipboardList} title={t("visitReport")}>
            <VisitReport report={data} num={num} pct={pct} />
          </Section>
        </div>

        <Section icon={CalendarCheck} title={t("daily")}>
          <DailyTable days={data?.days ?? []} total={cur} loading={pending} num={num} pct={pct} />
        </Section>
      </div>
    </>
  );
}

/** Việc cần làm lúc này. `staff` có danh sách = đang xem cả đội → thêm cột người phụ trách. */
function TodoSection({ todos, loading, staff }: { todos: Todo[] | null; loading: boolean; staff: StaffRef[] | null }) {
  const t = useTranslations("performance");
  const tt = useTranslations("telesales");
  const mounted = useMounted(); // giờ hẹn theo múi giờ máy người xem, server (UTC) dựng trước sẽ lệch
  const [picked, setPicked] = React.useState<TodoKind | null>(null);
  const [page, setPage] = React.useState(1);
  const of = (kind: TodoKind) => (todos ?? []).filter((x) => x.kind === kind);
  // Chưa chọn thì mở nhóm đầu tiên còn việc.
  const kind = picked ?? TODO_KINDS.find((k) => of(k).length) ?? "overdue";
  const rows = of(kind);

  const columns: TableProps<Todo>["columns"] = [
    { key: "at", title: t(kind === "followUp" ? "dueAt" : "visitAt"), width: 130,
      render: (_, r) => <DateTimeCell value={mounted ? r.at : null} className={kind === "unconfirmed" ? undefined : "text-destructive"} /> },
    { key: "customer", title: t("customer"), render: (_, r) => (
      <NamePhone title={r.customer.full_name} phone={r.customer.phone} name={
        // `?customer=` mở sẵn hồ sơ 360° của khách ở trang đó.
        <Link className="hover:text-primary hover:underline" href={`/customers/${kind === "followUp" ? "potential" : "bookings"}?customer=${r.customer.id}`}>
          {r.customer.full_name}
        </Link>} />
    ) },
    ...(staff ? [{ key: "staff", title: tt("col.staff"), render: (_: unknown, r: Todo) => staffName(staff, r.staff_id) }] : []),
  ];

  return (
    <Section icon={ListTodo} title={t("todo")}>
      <FilterTabs value={kind} onChange={(k) => { setPicked(k); setPage(1); }} ariaLabel={t("todo")}
        items={TODO_KINDS.map((k) => ({ value: k, label: t(`todoKind.${k}`), count: todos ? of(k).length : undefined }))} />
      <DataTable<Todo> pageSize={5} page={page} onPageChange={setPage} loading={loading} columns={columns} dataSource={rows} empty={t("todoEmpty")} />
    </Section>
  );
}

function DailyTable({ days, total, loading, num, pct }: {
  days: PersonalDay[]; total?: PersonalStats; loading: boolean; num: (v: number) => string; pct: (v: number | null) => string;
}) {
  const t = useTranslations("performance");
  const tt = useTranslations("telesales");
  const n = (v: number) => (v ? <span className="tabular-nums">{num(v)}</span> : DASH);
  const cells: { key: string; title: string; render: (s: PersonalStats) => React.ReactNode }[] = [
    { key: "bookings", title: tt("card.bookings"), render: (s) => n(s.bookings) },
    { key: "deposits", title: t("deposits"), render: (s) => n(s.deposits) },
    { key: "scheduled", title: t("scheduled"), render: (s) => n(s.scheduled) },
    ...OUTCOMES.map((k) => ({ key: k, title: t(`outcome.${k}`), render: (s: PersonalStats) => n(s[k]) })),
    { key: "showRate", title: t("showRate"), render: (s) => <span className="tabular-nums">{pct(ratio(s.arrived, s.scheduled))}</span> },
    { key: "bought", title: t("bought"), render: (s) => n(s.bought) },
  ];
  return (
    <DataTable<PersonalDay> rowKey="date" pageSize={10} loading={loading} dataSource={days.toReversed()} empty={t("empty")}
      columns={[
        { key: "date", title: t("date"), fixed: "left", render: (_, r) => <span className="font-medium tabular-nums">{dayjs(r.date).format("DD/MM/YYYY")}</span> },
        ...cells.map((c) => ({ key: c.key, title: c.title, align: "right" as const, render: (_: unknown, r: PersonalDay) => c.render(r) })),
      ]}
      summary={() => total && days.length > 1 ? (
        <Table.Summary.Row className="bg-muted/50 font-semibold">
          <Table.Summary.Cell index={0}>{tt("total")}</Table.Summary.Cell>
          {cells.map((c, i) => <Table.Summary.Cell key={c.key} index={i + 1} align="right">{c.render(total)}</Table.Summary.Cell>)}
        </Table.Summary.Row>
      ) : null} />
  );
}
