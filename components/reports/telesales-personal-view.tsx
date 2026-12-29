"use client";

import * as React from "react";
import Link from "next/link";
import { Alert, Table, Tooltip, type TableProps } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import { CalendarCheck, CalendarDays, CalendarPlus, Inbox, ListTodo, Percent, PieChart, ShoppingBag, Target, TrendingUp, UserCheck, UserPlus, Wallet } from "lucide-react";

import { getPersonalReport, getPersonalTodos } from "@/app/(app)/customers/performance/actions";
import type { TelesalesChannelsResponse } from "@/app/api/telesales-channels/route";
import { DASH, DateTimeCell } from "@/components/common/cells";
import { ClearableSelect } from "@/components/common/clearable-select";
import { DataTable } from "@/components/common/data-table";
import { initialRange as presetToday } from "@/components/common/date-range-filter";
import { FilterTabs } from "@/components/common/filter-tabs";
import { NamePhone } from "@/components/common/name-phone";
import { Section } from "@/components/common/section";
import { StatCard, StatRow } from "@/components/common/stat-card";
import { staffLabel, staffName, type StaffRef } from "@/components/common/user-avatar";
import { ChannelTable } from "@/components/customers/smax-report-tables";
import { CountShare } from "@/components/reports/count-share";
import { DeltaHint } from "@/components/reports/delta-hint";
import { Donut } from "@/components/reports/donut";
import { ReportToolbar } from "@/components/reports/report-toolbar";
import { TrendChart } from "@/components/reports/telesales-charts";
import type { DateRange } from "@/lib/date-presets";
import { formatPct } from "@/lib/percent";
import { ratio } from "@/lib/reports";
import { sumChannels } from "@/lib/smax-inbox";
import { OUTCOMES, settled, TODO_KINDS, type Outcome, type PersonalDay, type PersonalStats, type Todo, type TodoKind } from "@/lib/telesales-personal";
import { cn } from "@/lib/utils";

const OUTCOME_COLOR: Record<Outcome, string> = {
  arrived: "var(--success)",
  rescheduled: "var(--warning)",
  cancelled: "var(--destructive)",
  overdue: "var(--chart-5)",
  upcoming: "var(--muted-foreground)",
};

/** Tải lại mỗi khi `fetcher` đổi; giữ dữ liệu cũ trong lúc chờ, bỏ kết quả của lượt cũ về muộn. */
function useLoad<T>(fetcher: () => Promise<T>) {
  const [result, setResult] = React.useState<T | null>(null);
  const [pending, startTransition] = React.useTransition();
  const requestId = React.useRef(0);
  const load = React.useCallback(() => {
    const current = ++requestId.current;
    startTransition(async () => {
      const next = await fetcher();
      if (current === requestId.current) setResult(next);
    });
  }, [fetcher]);
  React.useEffect(load, [load]);
  return { result, pending, load };
}

const fetchChannels = (range: DateRange, staff: string): Promise<TelesalesChannelsResponse> =>
  fetch(`/api/telesales-channels?${new URLSearchParams({ ...range, staff })}`, { cache: "no-store" })
    .then(async (r) => ((await r.json().catch(() => null)) as TelesalesChannelsResponse | null) ?? { data: null, error: `HTTP ${r.status}` })
    .catch((e: Error) => ({ data: null, error: e.message }));

/** Hiệu suất cá nhân của Telesales. `staff` null = chỉ xem số của mình (server khoá); có danh sách = chọn từng người, bỏ trống là cả đội. */
export function TelesalesPersonalView({ staff, initialStaff, initialRange }: {
  staff: StaffRef[] | null;
  initialStaff: string;
  initialRange: DateRange | null;
}) {
  const t = useTranslations("performance");
  const tt = useTranslations("telesales");
  const locale = useLocale();
  const [range, setRange] = React.useState(() => initialRange ?? presetToday("thisMonth"));
  const [staffId, setStaffId] = React.useState(initialStaff);

  const report = useLoad(React.useCallback(() => getPersonalReport(range.from, range.to, staffId || null), [range, staffId]));
  const todos = useLoad(React.useCallback(() => getPersonalTodos(staffId || null), [staffId]));
  // SMAX trả chậm hơn DB → tải riêng, không bắt cả trang chờ.
  const channels = useLoad(React.useCallback(() => fetchChannels(range, staffId), [range, staffId]));

  const num = (v: number) => v.toLocaleString(locale);
  const pct = (v: number | null) => (v == null ? "—" : formatPct(v, locale));
  const data = report.result?.data ?? null;
  const cur = data?.cur;
  const prev = data?.prev;
  const loading = !report.result;
  // Đổi người / đổi kỳ: số SMAX cũ không được ghép với số mới của DB.
  const smax = channels.pending ? null : channels.result;
  const leads = smax?.data ? sumChannels(smax.data).conversations : null;

  const count = (v: number | undefined, of?: number | null) => {
    if (v == null) return "—";
    const share = ratio(v, of ?? null);
    return <CountShare value={num(v)} share={share == null ? null : pct(share)} />;
  };
  const delta = (k: keyof PersonalStats, note?: React.ReactNode) => <DeltaHint cur={cur?.[k]} prev={prev?.[k]} note={note} />;

  return (
    <>
      <ReportToolbar range={range} onRangeChange={setRange} pending={report.pending || todos.pending || channels.pending}
        onReload={() => { report.load(); todos.load(); channels.load(); }}>
        {staff ? (
          <ClearableSelect value={staffId} onChange={setStaffId} placeholder={t("team")} ariaLabel={tt("col.staff")} searchable="title"
            className="min-w-44 max-sm:order-last max-sm:w-full"
            options={staff.map((s) => ({ value: s.id, title: s.user_name, label: staffLabel(s) }))} />
        ) : null}
      </ReportToolbar>

      {report.result?.error ? <Alert type="error" showIcon title={report.result.error} /> : null}

      <div className={cn("fade-load flex flex-col gap-4", report.pending && report.result && "is-loading")}>
        <StatRow>
          <StatCard label={tt("col.data")} icon={UserPlus} iconTone="info" loading={!smax}
            value={leads == null ? <Tooltip title={smax?.error ?? tt("noTag")}><span className="cursor-help">—</span></Tooltip> : num(leads)} />
          <StatCard label={tt("card.bookings")} icon={CalendarPlus} loading={loading} value={count(cur?.bookings, leads)} hint={delta("bookings")} />
          <StatCard label={t("deposits")} icon={Wallet} loading={loading} value={count(cur?.deposits, cur?.bookings)} hint={delta("deposits")} />
          <StatCard label={t("scheduled")} icon={CalendarDays} loading={loading} value={count(cur?.scheduled)} hint={delta("scheduled")} />
          <StatCard label={t("outcome.arrived")} icon={UserCheck} iconTone="success" loading={loading} value={count(cur?.arrived)}
            hint={delta("arrived", cur?.sameDay ? t("sameDay", { n: num(cur.sameDay) }) : null)} />
          <StatCard label={t("showRate")} icon={Target} iconTone="success" loading={loading} value={pct(cur ? ratio(cur.arrived, settled(cur)) : null)}
            hint={cur ? t("ofSettled", { n: num(settled(cur)) }) : null} />
          <StatCard label={t("bought")} icon={ShoppingBag} iconTone="success" loading={loading} value={count(cur?.bought, cur?.arrived)} hint={delta("bought")} />
          <StatCard label={tt("col.arrivedData")} icon={Percent} iconTone="info" loading={loading || !smax} value={pct(ratio(cur?.arrived ?? null, leads))} />
        </StatRow>
      </div>

      <TodoSection todos={todos.result?.data ?? null} error={todos.result?.error} loading={todos.pending} staff={staffId ? null : staff} />

      <div className={cn("fade-load flex flex-col gap-4", report.pending && report.result && "is-loading")}>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
          <Section className="surface p-4" icon={TrendingUp} title={tt("trend")}>
            {data ? (
              <TrendChart ariaLabel={tt("trend")} labels={data.days.map((d) => dayjs(d.date).format("DD/MM"))}
                series={[
                  { label: tt("card.bookings"), data: data.days.map((d) => d.bookings) },
                  { label: t("outcome.arrived"), data: data.days.map((d) => d.arrived) },
                ]} />
            ) : <div className={cn("h-60 rounded-lg bg-muted/60", loading && "animate-pulse")} />}
          </Section>
          <Section className="surface p-4" icon={PieChart} title={t("outcomes")}>
            <Donut ariaLabel={t("outcomes")} label={t("scheduled")}
              slices={cur ? OUTCOMES.map((k) => ({ key: k, label: t(`outcome.${k}`), value: cur[k], color: OUTCOME_COLOR[k] })) : null} />
          </Section>
        </div>

        <Section className="surface p-4" icon={Inbox} title={t("channels")}>
          {smax && !smax.data
            ? <Alert type={smax.error ? "warning" : "info"} showIcon title={smax.error ? tt("smaxUnavailable") : tt("noTag")} description={smax.error} />
            : <ChannelTable scope={smax?.data ?? null} channel="" loading={!smax} />}
        </Section>

        <Section icon={CalendarCheck} title={t("daily")}>
          <DailyTable days={data?.days ?? []} total={cur} loading={loading} num={num} pct={pct} />
        </Section>
      </div>
    </>
  );
}

/** Việc cần làm lúc này. `staff` có danh sách = đang xem cả đội → thêm cột người phụ trách. */
function TodoSection({ todos, error, loading, staff }: { todos: Todo[] | null; error?: string; loading: boolean; staff: StaffRef[] | null }) {
  const t = useTranslations("performance");
  const tt = useTranslations("telesales");
  const [picked, setPicked] = React.useState<TodoKind | null>(null);
  const [page, setPage] = React.useState(1);
  const of = (kind: TodoKind) => (todos ?? []).filter((x) => x.kind === kind);
  // Chưa chọn thì mở nhóm đầu tiên còn việc.
  const kind = picked ?? TODO_KINDS.find((k) => of(k).length) ?? "overdue";
  const rows = of(kind);

  const columns: TableProps<Todo>["columns"] = [
    { key: "at", title: t(kind === "followUp" ? "dueAt" : "visitAt"), width: 130,
      render: (_, r) => <DateTimeCell value={r.at} className={kind === "unconfirmed" ? undefined : "text-destructive"} /> },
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
      {error ? <Alert type="error" showIcon title={error} /> : <>
        <FilterTabs value={kind} onChange={(k) => { setPicked(k); setPage(1); }} ariaLabel={t("todo")}
          items={TODO_KINDS.map((k) => ({ value: k, label: t(`todoKind.${k}`), count: todos ? of(k).length : undefined }))} />
        <DataTable<Todo> pageSize={5} page={page} onPageChange={setPage} loading={loading} columns={columns} dataSource={rows} empty={t("todoEmpty")} />
      </>}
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
    { key: "showRate", title: t("showRate"), render: (s) => <span className="tabular-nums">{pct(ratio(s.arrived, settled(s)))}</span> },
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
