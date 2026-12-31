"use client";

import * as React from "react";
import { Alert, Button, DatePicker, Tooltip, type TableProps } from "antd";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import { Bookmark, CalendarDays, MessageSquareText, Percent, RefreshCw, SlidersHorizontal, UserCheck } from "lucide-react";

import type { AdMessagesResponse } from "@/app/api/telesales-ad-messages/route";
import { getTelesalesKpi, type KpiData } from "@/app/(app)/customers/performance/actions";
import { ClearableSelect } from "@/components/common/clearable-select";
import { DataTable } from "@/components/common/data-table";
import { todayYmd } from "@/components/common/date-range-filter";
import { Section } from "@/components/common/section";
import { StatCard, type IconTone } from "@/components/common/stat-card";
import { staffLabel, UserAvatar, type StaffRef } from "@/components/common/user-avatar";
import { Rank } from "@/components/reports/rank-badge";
import { IncomeCard, sumIncome, TodoCard, type IncomeRow } from "@/components/reports/telesales-income";
import { TelesalesKpiModal } from "@/components/reports/telesales-kpi-modal";
import { useStaffData } from "@/components/reports/telesales-report-view";
import { useTelesalesChannels } from "@/components/reports/use-telesales-channels";
import { useIsTouch } from "@/hooks/use-is-mobile";
import { useMoney } from "@/hooks/use-money";
import type { DateRange } from "@/lib/date-presets";
import { fetchSmax } from "@/lib/fetch-smax";
import { monthOf } from "@/lib/report-kpi";
import { staffAlias, sumChannels } from "@/lib/smax-inbox";
import { incomeOf, KPI_METRICS, kpiScore, kpiTargets, kpiValues, type KpiMetric, type KpiValues } from "@/lib/telesales-kpi";
import { cn } from "@/lib/utils";

const CARDS: Record<KpiMetric, { icon: React.ElementType; tone: IconTone; bar: string; text: string }> = {
  messages: { icon: MessageSquareText, tone: "primary", bar: "bg-primary", text: "text-primary" },
  bookings: { icon: Bookmark, tone: "pink", bar: "bg-pink", text: "text-pink" },
  scheduled: { icon: CalendarDays, tone: "warning", bar: "bg-warning", text: "text-warning" },
  arrived: { icon: UserCheck, tone: "success", bar: "bg-success", text: "text-success" },
  arrivedRate: { icon: Percent, tone: "primary", bar: "bg-primary", text: "text-primary" },
};
type Row = IncomeRow & { values: KpiValues; score: number | null };

/** Tin nhắn mới của cả đội, lấy từ quảng cáo Facebook; null = đang tải. Chỉ gọi khi `enabled` (đang xem cả đội). */
function useAdMessages({ from, to }: DateRange, reloads: number, enabled: boolean): AdMessagesResponse | null {
  const query = new URLSearchParams({ from, to }).toString();
  const key = `${query}|${reloads}`;
  const [state, setState] = React.useState<{ key: string; res: AdMessagesResponse } | null>(null);
  React.useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    void fetchSmax<AdMessagesResponse>(`/api/telesales-ad-messages?${query}`, ctrl.signal, (res) => setState({ key, res }));
    return () => ctrl.abort();
  }, [query, key, enabled]);
  return state?.key === key ? state.res : null;
}

/** Tab KPI: 5 chỉ số của tháng so với mục tiêu, bảng xếp hạng cả đội. `staff` null = Telesales xem số của mình (`initialStaff`). */
export function TelesalesKpiView({ staff, initialStaff, canSet }: { staff: StaffRef[] | null; initialStaff: string; canSet: boolean }) {
  const t = useTranslations("performance");
  const tt = useTranslations("telesales");
  const tr = useTranslations("reports");
  const locale = useLocale();
  const money = useMoney();
  const touch = useIsTouch();
  const [month, setMonth] = React.useState(() => monthOf(todayYmd()));
  const [staffId, setStaffId] = React.useState(initialStaff);
  const [reloads, setReloads] = React.useState(0);
  const [data, setData] = React.useState<KpiData | null>(null);
  const [setting, setSetting] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  const requestId = React.useRef(0);

  const load = React.useCallback(() => {
    const current = ++requestId.current;
    startTransition(async () => {
      const next = await getTelesalesKpi(month)
        .catch((e: Error): KpiData => ({ month, to: month, counts: null, todos: null, targets: null, error: e.message }));
      if (current === requestId.current) setData(next);
    });
  }, [month]);
  React.useEffect(load, [load]);

  const ready = data?.month === month ? data : null; // không ghép số tháng cũ với tháng mới chọn
  const today = todayYmd();
  const end = dayjs(month).endOf("month").format("YYYY-MM-DD");
  const range = React.useMemo(() => ({ from: month, to: end < today ? end : today }), [month, end, today]);
  const channels = useTelesalesChannels(range, staffId, reloads);
  // Cả đội: Tin nhắn mới theo Facebook. Từng người và hoa hồng: theo SMAX, vì Facebook không chia theo nhân viên.
  const wholeTeam = !!staff && !staffId;
  const ads = useAdMessages(range, reloads, wholeTeam);
  // Số từng người chỉ cần cho bảng xếp hạng; chờ lượt trên xong vì SMAX dễ nghẽn khi gọi cùng lúc.
  const [teamPeriod, setTeamPeriod] = React.useState<typeof range>();
  const period = teamPeriod?.from === range.from && teamPeriod.to === range.to ? teamPeriod : undefined;
  if (staff && channels && !period) setTeamPeriod(range);
  const smaxStaff = useStaffData(period);

  const num = (v: number, digits = 0) => v.toLocaleString(locale, { maximumFractionDigits: digits });
  /** Tỉ lệ ở tab này giữ 2 số lẻ như demo: làm tròn lên thì 14,2% hiện thành 15%, tưởng đã đạt. */
  const rate = (v: number) => `${num(v * 100, 2)}%`;
  const show = (key: KpiMetric, v: number) => (key === "arrivedRate" ? rate(v) : num(v));

  const counts = ready?.counts;
  // Telesales: server chỉ trả lịch của mình nên lấy tổng.
  const own = staff && staffId ? counts?.byStaff[staffId] : counts?.total;
  const messages = wholeTeam ? ads?.messages ?? null : channels?.data ? sumChannels(channels.data).conversations : null;
  const values = counts ? kpiValues(own, messages) : null;
  const targets = ready?.targets ? kpiTargets(ready.targets, staffId || null, month) : {};

  const card = (key: KpiMetric) => {
    const { icon, tone, bar, text } = CARDS[key];
    const value = values?.[key];
    const target = targets[key];
    const byMessages = key === "messages" || key === "arrivedRate";
    const source = wholeTeam ? ads : channels;
    const share = value != null && target ? value / target : null;
    const gap = value != null && target ? value - target : null;
    const gapText = gap == null ? null : key === "arrivedRate" ? t("kpi.points", { n: num(Math.abs(gap) * 100, 2) }) : num(Math.abs(gap));
    return (
      <StatCard key={key} icon={icon} iconTone={tone} loading={!ready || (byMessages && !source)}
        label={<span title={byMessages ? t(wholeTeam ? "kpi.teamMessagesHint" : "kpi.staffMessagesHint") : key === "bookings" ? undefined : t("kpi.dueHint")}>{t(`kpi.metric.${key}`)}</span>}
        value={<>
          {value == null ? <Tooltip title={byMessages ? source?.error ?? tt("noTag") : ready?.error}><span className="cursor-help">—</span></Tooltip> : show(key, value)}
          {target ? <span className="text-sm font-normal text-muted-foreground"> / {show(key, target)}</span> : null}
        </>}
        hint={
          <span className="block">
            <span className="mb-1.5 block h-1.5 overflow-hidden rounded-full bg-muted">
              <span className={cn("block h-full rounded-full", bar)} style={{ width: `${Math.min(share ?? 0, 1) * 100}%` }} />
            </span>
            <span className="flex justify-between gap-2 tabular-nums">
              <span>{!target ? t("kpi.unset") : gap == null ? "—" : gap === 0 ? t("kpi.met") : t(gap < 0 ? "kpi.short" : "kpi.over", { n: gapText! })}</span>
              {/* Làm tròn xuống 1 số lẻ: còn thiếu thì không bao giờ hiện 100%. */}
              {share == null ? null : <span className={cn("font-semibold", text)}>{num(Math.floor(share * 1000 + 1e-9) / 10, 1)}%</span>}
            </span>
          </span>
        } />
    );
  };

  const people: Row[] = (counts && staff ? staff : []).map((s) => {
    const smax = smaxStaff?.data?.[staffAlias(s.user_name) ?? ""];
    const v = kpiValues(counts!.byStaff[s.id], smax?.data ?? null);
    const c = counts!.byStaff[s.id];
    return { ...s, values: v, sameDay: c?.sameDay ?? 0, income: incomeOf(c, v.messages), score: ready?.targets ? kpiScore(v, kpiTargets(ready.targets, s.id, month)) : null };
  }).filter((r) => r.values.messages || r.values.bookings || r.values.scheduled);
  people.sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.values.arrived! - a.values.arrived!);
  const scores = people.map((p) => p.score ?? 0);

  // Chọn 1 người: lấy đúng dòng của người đó trong bảng. Telesales: tự tính từ số của mình.
  const mine = !counts || !values ? [] : staff ? people.filter((p) => !staffId || p.id === staffId)
    : [{ id: initialStaff, user_name: "", avatar_url: null, values, sameDay: counts.total.sameDay, income: incomeOf(counts.total, values.messages) }];
  const who = !staff ? null : staffId ? staff.find((s) => s.id === staffId)?.user_name : t("team");
  const of = (x: { total: number; byStaff: Record<string, number> } | undefined) => x && (staff && staffId ? x.byStaff[staffId] ?? 0 : x.total);

  const waiting = <span className="inline-block h-3 w-8 animate-pulse rounded bg-muted align-middle" />;
  const columns: TableProps<Row>["columns"] = [
    { key: "name", title: tt("col.staff"), fixed: "left", width: 200, render: (_, r) => (
      <span className="flex min-w-0 items-center gap-2 whitespace-nowrap">
        <Rank values={scores} value={r.score ?? 0} />
        <UserAvatar src={r.avatar_url} size={22} />
        <button type="button" className="cursor-pointer truncate font-medium hover:text-primary hover:underline"
          onClick={() => { setStaffId(r.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>{r.user_name}</button>
      </span>
    ) },
    ...KPI_METRICS.map((key) => ({
      key, title: t(`kpi.metric.${key}`), align: "right" as const, sorter: (a: Row, b: Row) => (a.values[key] ?? -1) - (b.values[key] ?? -1),
      render: (_: unknown, { values: v }: Row) => (
        <span className="tabular-nums">{v[key] != null ? show(key, v[key]) : smaxStaff ? "—" : waiting}</span>
      ),
    })),
    { key: "score", title: t("kpi.score"), align: "right", sorter: (a, b) => (a.score ?? -1) - (b.score ?? -1), render: (_, r) => (
      r.score != null ? <span className="font-semibold tabular-nums">{num(r.score, 1)}/100</span>
        : smaxStaff ? <Tooltip title={t("kpi.noScore")}><span className="cursor-help text-muted-foreground">—</span></Tooltip> : waiting
    ) },
    { key: "income", title: t("income.total"), align: "right", sorter: (a, b) => (a.income.commission ?? -1) + a.income.bonus - (b.income.commission ?? -1) - b.income.bonus, render: (_, r) => (
      r.income.commission != null ? <span className="tabular-nums">{money(r.income.commission + r.income.bonus)}</span>
        : smaxStaff ? <Tooltip title={t("income.noData")}><span className="cursor-help text-muted-foreground">—</span></Tooltip> : waiting
    ) },
  ];

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <DatePicker picker="month" format="MM/YYYY" allowClear={false} inputReadOnly={touch} aria-label={t("kpi.month")} value={dayjs(month)}
          disabledDate={(d) => d.isAfter(dayjs(), "month")} onChange={(d) => { if (d) setMonth(d.format("YYYY-MM-01")); }} />
        {staff ? (
          <ClearableSelect value={staffId} onChange={setStaffId} placeholder={t("team")} ariaLabel={tt("col.staff")} searchable="title" className="min-w-44"
            options={staff.map((s) => ({ value: s.id, title: s.user_name, label: staffLabel(s) }))} />
        ) : null}
        <Button icon={<RefreshCw className={cn("size-4", pending && "animate-spin")} />} aria-label={tr("refresh")} title={tr("refresh")}
          onClick={() => { setReloads((n) => n + 1); setTeamPeriod(undefined); load(); }} />
        {canSet && staff ? (
          <Button type="primary" className="ms-auto" icon={<SlidersHorizontal className="size-4" />} disabled={!ready?.targets} onClick={() => setSetting(true)}>{t("kpi.set")}</Button>
        ) : null}
      </div>

      {ready?.error ? <Alert type="error" showIcon title={ready.error} /> : null}
      {wholeTeam && ads?.error ? <Alert type="warning" showIcon title={`Facebook Ads: ${ads.error}`} /> : null}

      <div className={cn("fade-load flex flex-col gap-4", pending && ready && "is-loading")}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5 compact:gap-2 max-md:[&>:last-child]:col-span-2">{KPI_METRICS.map(card)}</div>
        <div className="grid gap-4 lg:grid-cols-2">
          <IncomeCard rows={staff ? people : mine} sum={sumIncome(mine)} who={who} loading={!ready || !(staff ? smaxStaff : channels)} rate={rate} />
          <TodoCard loading={!ready} replyLoading={!channels} staff={staffId} range={{ from: month, to: end }}
            counts={{ late: counts ? own?.late ?? 0 : undefined, confirm: of(ready?.todos?.confirm), followUp: of(ready?.todos?.followUp), reply: channels?.reply?.unanswered }} />
        </div>
        {staff ? (
          <Section title={t("kpi.ranking")}>
            <DataTable<Row> pageSize={0} loading={!ready} columns={columns} dataSource={people} empty={tt("noStaff")} />
            {smaxStaff?.error ? <Alert className="mt-3" type="warning" showIcon title={tt("smaxUnavailable")} description={smaxStaff.error} /> : null}
          </Section>
        ) : null}
      </div>

      {setting && ready?.targets && staff ? (
        <TelesalesKpiModal rows={ready.targets} month={month} staff={staff} initialStaff={staffId} onClose={() => setSetting(false)} onSaved={load} />
      ) : null}
    </>
  );
}
