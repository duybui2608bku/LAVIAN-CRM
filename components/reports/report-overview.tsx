"use client";

import * as React from "react";
import { Tooltip } from "antd";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowDownRight, ArrowUpRight, Banknote, CalendarCheck, CalendarClock, CalendarX2, CircleCheck, HandCoins, Headset, Megaphone,
  MessageCircle, Percent, ReceiptText, ShoppingBag, TrendingUp, UserCheck, UserPlus, UserX, Wallet,
} from "lucide-react";

import type { Report } from "@/app/(app)/reports/actions";
import { useCurrency } from "@/components/common/currency";
import { FilterTabs } from "@/components/common/filter-tabs";
import { Section } from "@/components/common/section";
import { ICON_TONE, type IconTone } from "@/components/common/stat-card";
import { convertMoney, formatAdMoney, formatCompactFromIdr, formatFromIdr, IDR_CURRENCY } from "@/lib/currency";
import { formatPct } from "@/lib/percent";
import { isKpi, kpiDef, kpiResult, monthOf, monthProgress, targetFor, targetsOf, type Stat, type Stats } from "@/lib/report-kpi";
import { AD_MONEY, change, dayCount, IDR_MONEY, LOWER_IS_BETTER, ratio, type Metric } from "@/lib/reports";
import { cn } from "@/lib/utils";

/** Màu bộ phận dùng chung cả trang: Marketing cam, Telesales tím, Sales hồng. */
export const TEAMS = {
  marketing: { name: "Marketing", tone: "warning", icon: Megaphone, color: "var(--chart-2)" },
  tele: { name: "Telesales", tone: "primary", icon: Headset, color: "var(--chart-1)" },
  sales: { name: "Sales", tone: "pink", icon: TrendingUp, color: "var(--chart-3)" },
} as const satisfies Record<string, { name: string; tone: IconTone; icon: React.ElementType; color: string }>;
type Team = keyof typeof TEAMS;
const TEAM_KEYS = Object.keys(TEAMS) as Team[];
/** Nền và màu biểu tượng đầu khối, viết đủ class để Tailwind nhận ra. */
const HEAD: Record<Team, string> = {
  marketing: "bg-warning/10 [&_h3_svg]:text-warning", tele: "bg-primary/10 [&_h3_svg]:text-primary", sales: "bg-pink/10 [&_h3_svg]:text-pink",
};

type Unit = "messages" | "bookings" | "due" | "arrivals" | "purchases";
/** Dòng phụ: `per` = số lượng dùng để chia, `share` = tỉ lệ so với, `parts` = "tử / mẫu". */
type Hint = { per: Unit } | { share: Unit } | { parts: [Metric, Unit] };
type Cell = { stat: Stat; icon: React.ElementType; hint?: Hint };

const JOURNEY: readonly { stat: Metric; teams: readonly Team[]; share?: Unit; sub?: Metric }[] = [
  { stat: "messages", teams: ["marketing", "tele"] },
  { stat: "bookings", teams: ["marketing", "tele"], share: "messages" },
  { stat: "scheduled", teams: TEAM_KEYS, sub: "confirmed" },
  { stat: "arrivals", teams: ["tele", "sales"], sub: "arrivedSameDay" },
  { stat: "purchases", teams: ["sales"] },
  { stat: "revenue", teams: ["sales"] },
];

const PANELS: Record<Team, { main: Cell; cells: readonly Cell[] }> = {
  marketing: {
    main: { stat: "spend", icon: Wallet },
    cells: [
      { stat: "costPerMessage", icon: MessageCircle, hint: { per: "messages" } },
      { stat: "costPerBooking", icon: CalendarCheck, hint: { per: "bookings" } },
      { stat: "costPerArrival", icon: UserCheck, hint: { per: "arrivals" } },
      { stat: "costPerPurchase", icon: ShoppingBag, hint: { per: "purchases" } },
      { stat: "adsPct", icon: Percent },
      { stat: "mer", icon: TrendingUp },
    ],
  },
  tele: {
    main: { stat: "arrivalRate", icon: CircleCheck, hint: { parts: ["arrivals", "messages"] } },
    cells: [
      { stat: "data", icon: UserPlus, hint: { share: "messages" } },
      { stat: "deposits", icon: HandCoins, hint: { share: "bookings" } },
      { stat: "showRate", icon: UserCheck, hint: { parts: ["arrivals", "due"] } },
      { stat: "noShows", icon: UserX, hint: { share: "due" } },
      { stat: "cancelled", icon: CalendarX2, hint: { share: "due" } },
      { stat: "rescheduled", icon: CalendarClock, hint: { share: "due" } },
    ],
  },
  sales: {
    main: { stat: "closeRate", icon: ShoppingBag, hint: { parts: ["purchases", "arrivals"] } },
    cells: [
      { stat: "avgOrder", icon: ShoppingBag, hint: { per: "purchases" } },
      { stat: "revenuePerArrival", icon: ReceiptText, hint: { per: "arrivals" } },
      { stat: "collected", icon: Banknote },
      { stat: "collectedRate", icon: Percent },
      { stat: "debt", icon: HandCoins },
      { stat: "buyRate", icon: Percent, hint: { parts: ["purchases", "messages"] } },
    ],
  },
};

const FB_STATS: ReadonlySet<Stat> = new Set(["spend", "messages", "costPerMessage", "costPerBooking", "costPerArrival", "costPerPurchase", "adsPct", "mer", "arrivalRate", "buyRate"]);
const PCT_STATS: ReadonlySet<Stat> = new Set(["adsPct", "arrivalRate", "showRate", "closeRate", "buyRate", "collectedRate"]);
const has = (set: ReadonlySet<Metric>, s: Stat) => (set as ReadonlySet<Stat>).has(s);
const isIdr = (s: Stat) => has(IDR_MONEY, s) || s === "revenuePerArrival";

const Bone = ({ className }: { className?: string }) => <span className={cn("inline-block h-6 w-24 max-w-full animate-pulse rounded-md bg-muted", className)} />;

/** Phần đầu trang Báo cáo: mục tiêu tháng, hành trình khách hàng, 3 khối bộ phận, trải nghiệm khách hàng. */
export function ReportOverview({ report, cur, prev, from, to, pending }: {
  report: Report | null; cur: Stats | null; prev: Stats | null; from: string; to: string; pending: boolean;
}) {
  const t = useTranslations("reports");
  const locale = useLocale();
  const shown = useCurrency();
  const [team, setTeam] = React.useState<Team | "all">("all");
  const kpis = report?.kpis ?? [];
  const days = dayCount(from, to);

  const num = (v: number) => v.toLocaleString(locale);
  const pct = (v: number) => formatPct(v, locale);
  const money = (idr: number) => formatFromIdr(idr, shown);
  const times = (v: number) => t("times", { n: v.toLocaleString(locale, { maximumFractionDigits: 2 }) });
  const fmt = (s: Stat, v: number | null) =>
    v == null ? "—" : PCT_STATS.has(s) ? pct(v) : s === "mer" ? times(v) : isIdr(s) ? money(v)
      : has(AD_MONEY, s) ? formatAdMoney(v, report?.currency, locale, shown) : num(v);
  /** Số để so với KPI: tiền quảng cáo đổi về Rupiah. */
  const toIdr = (s: Stat, v: number | null) => (has(AD_MONEY, s) ? convertMoney(v, report?.currency, IDR_CURRENCY, shown.rate) : v);

  /** Số chính. Tiền dài hơn ô thì viết gọn, rê chuột vẫn thấy đủ; nguồn lỗi thì gạch ngang kèm lý do. */
  const valueOf = (s: Stat, wide = false) => {
    if (!cur) return <Bone />;
    const v = cur[s];
    const error = v == null ? ((FB_STATS.has(s) ? report?.errors.fb : null) ?? report?.errors.db) : null;
    if (error) return <Tooltip title={error}><span className="text-muted-foreground">—</span></Tooltip>;
    const full = fmt(s, v);
    const idr = isIdr(s) || has(AD_MONEY, s) ? toIdr(s, v) : null;
    if (idr == null || full.length <= 11) return full;
    return (
      <span title={full}>
        <span className={wide ? "@max-[9em]:hidden" : "@max-[8em]:hidden"}>{full}</span>
        <span className={cn("hidden", wide ? "@max-[9em]:inline" : "@max-[8em]:inline")}>{formatCompactFromIdr(idr, locale, shown)}</span>
      </span>
    );
  };

  /** Tăng, giảm so với kỳ trước. Công nợ không so: thẻ kỳ trước đã có thêm thời gian để trả. */
  const deltaOf = (s: Stat) => {
    const delta = s === "debt" ? null : change(cur?.[s] ?? null, prev?.[s] ?? null);
    if (delta == null) return null;
    const good = delta === 0 || s === "spend" ? null : has(LOWER_IS_BETTER, s) ? delta < 0 : delta > 0;
    return (
      <span title={t("vsPrevious", { value: fmt(s, prev?.[s] ?? null) })}
        className={cn("inline-flex shrink-0 items-center gap-0.5 text-xs font-medium tabular-nums text-muted-foreground",
          good != null && (good ? "text-success" : "text-destructive"))}>
        {delta === 0 ? null : delta > 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
        {pct(Math.abs(delta))}
      </span>
    );
  };

  /** Mục tiêu của kỳ và mức đạt; chỉ số chưa đặt KPI → không hiện. */
  const goalOf = (s: Stat, bar = false) => {
    if (!cur || !isKpi(s)) return null;
    const target = targetFor(kpis, s, from, to);
    if (target == null) return null;
    const value = toIdr(s, cur[s]);
    const res = value == null ? null : kpiResult(s, value, target);
    const { down, unit } = kpiDef(s);
    const text = unit === "money" ? formatCompactFromIdr(target, locale, shown) : unit === "pct" ? targetPct(target, locale) : unit === "times" ? times(target) : num(Math.ceil(target));
    return (
      <div className="flex flex-col gap-1 text-xs">
        {bar && res ? <Bar share={res.share} label={t("goal.kpi", { value: text })} tone={res.met ? "bg-success" : "bg-primary"} /> : null}
        <div className="flex flex-wrap items-center justify-between gap-x-2 tabular-nums">
          <span className="text-muted-foreground">{t("goal.kpi", { value: `${down ? "≤ " : ""}${text}` })}</span>
          {res && value != null ? (
            <span className={cn("font-medium", res.met ? "text-success" : "text-destructive")}>
              {res.met ? t("goal.met") : down ? t("goal.over", { pct: pct(value / target - 1) }) : t("goal.reached", { pct: pct(res.share) })}
            </span>
          ) : null}
        </div>
      </div>
    );
  };

  const hintOf = (s: Stat, hint?: Hint) => {
    if (!cur || !hint) return null;
    if ("share" in hint) {
      const share = ratio(cur[s], cur[hint.share]);
      return share == null ? null : t(`hint.${hint.share}`, { pct: pct(share) });
    }
    const unit = "per" in hint ? hint.per : hint.parts[1];
    const n = cur[unit];
    if (n == null) return null;
    const text = t(`unit.${unit}`, { n: num(n) });
    return "per" in hint ? text : `${fmt(hint.parts[0], cur[hint.parts[0]])} / ${text}`;
  };

  const shownTeams = team === "all" ? TEAM_KEYS : [team];
  const steps = JOURNEY.filter((j) => team === "all" || j.teams.includes(team));
  const fade = cn("fade-load", pending && report && "is-loading");

  return (
    <>
      <MonthGoal report={report} money={money} className={fade} />

      <Section title={t("journey")} extra={
        <FilterTabs<Team | "all"> ariaLabel={t("journey")} value={team} onChange={setTeam}
          items={[{ value: "all", label: t("allTeams") }, ...TEAM_KEYS.map((k) => ({ value: k, label: TEAMS[k].name }))]} />
      }>
        <div className="@container">
          <div className={cn(fade, "grid grid-cols-2 gap-3 @min-[560px]:grid-cols-3 compact:gap-2", team === "all" ? "@min-[840px]:grid-cols-6" : steps.length === 4 ? "@min-[840px]:grid-cols-4" : null)}>
            {steps.map(({ stat, teams, share, sub }) => {
              const value = cur?.[stat] ?? null;
              const subValue = sub ? cur?.[sub] : null;
              const hint = share ? hintOf(stat, { share }) : sub ? (subValue == null ? null : `${t(`metric.${sub}`)}: ${num(subValue)}`)
                : value != null && days > 1 ? t("perDay", { n: stat === "revenue" ? formatCompactFromIdr(value / days, locale, shown) : num(Math.round(value / days)) }) : null;
              return (
                <div key={stat} className="surface flex min-w-0 flex-col gap-1.5 p-3 sm:px-4 compact:gap-1 compact:px-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-medium">{t(`metric.${stat}`)}</span>
                    {deltaOf(stat)}
                  </div>
                  <div className="@container text-2xl font-semibold tracking-tight whitespace-nowrap tabular-nums">{valueOf(stat)}</div>
                  {hint ? <p className="text-xs text-muted-foreground tabular-nums">{hint}</p> : null}
                  {goalOf(stat, true)}
                  <div className="mt-auto flex flex-wrap gap-x-2.5 gap-y-1 pt-1 text-xs text-muted-foreground">
                    {teams.map((k) => <span key={k} className="inline-flex items-center gap-1"><Dot color={TEAMS[k].color} />{TEAMS[k].name}</span>)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Section>

      <div className="@container">
        <div className={cn(fade, "grid gap-4 compact:gap-3", team === "all" && "@min-[840px]:grid-cols-3")}>
          {shownTeams.map((k) => {
            const { name, tone, icon: Icon } = TEAMS[k];
            const { main, cells } = PANELS[k];
            return (
              <section key={k} className="surface @container flex min-w-0 flex-col overflow-hidden" aria-label={name}>
                <div className={cn("flex flex-col gap-3 p-4 compact:gap-2 compact:p-3", HEAD[k])}>
                  <h3 className="flex items-center gap-2 text-lg font-semibold">
                    <span className="grid size-8 place-items-center rounded-lg bg-card"><Icon className="size-4" /></span>
                    {name}
                  </h3>
                  <div className="flex flex-col gap-1">
                    <span className="text-sm text-muted-foreground">{t(`metric.${main.stat}`)}</span>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="text-3xl font-semibold tracking-tight tabular-nums">{valueOf(main.stat, true)}</span>
                      {deltaOf(main.stat)}
                    </div>
                    <p className="min-h-4 text-xs text-muted-foreground tabular-nums">
                      {hintOf(main.stat, main.hint) ?? (main.stat === "spend" && cur?.spend != null && days > 1 ? t("perDay", { n: fmt("spend", cur.spend / days) }) : null)}
                    </p>
                    {goalOf(main.stat)}
                  </div>
                </div>
                {/* Kẻ vạch giữa các ô bằng nền + khe 1px, không phụ thuộc số cột. */}
                <div className="grid flex-1 grid-cols-2 gap-px border-t border-border bg-border @min-[700px]:grid-cols-3">
                  {cells.map(({ stat, icon: CellIcon, hint }) => (
                    <div key={stat} className="flex min-w-0 flex-col gap-1 bg-card p-3 sm:px-4 compact:px-3 compact:py-2">
                      <span className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
                        <span className={cn("grid size-6 shrink-0 place-items-center rounded-md compact:size-5", ICON_TONE[tone])}><CellIcon className="size-3.5 compact:size-3" /></span>
                        <span className="min-w-0">{t(`metric.${stat}`)}</span>
                      </span>
                      <div className="@container text-xl font-semibold tracking-tight whitespace-nowrap tabular-nums">{valueOf(stat)}</div>
                      <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs text-muted-foreground tabular-nums">
                        <span>{hintOf(stat, hint)}</span>
                        {deltaOf(stat)}
                      </div>
                      {goalOf(stat)}
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      <Experience report={report} money={money} className={fade} />
    </>
  );
}

/** Mục tiêu người dùng nhập giữ 1 số lẻ (7,5%), không làm tròn lên như số liệu. */
const targetPct = (v: number, locale: string) => `${(v * 100).toLocaleString(locale, { maximumFractionDigits: 1 })}%`;

const Dot = ({ color }: { color: string }) => <span className="size-1.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden />;

/** Thanh tiến độ; `mark` = vạch thời gian đã qua. */
function Bar({ share, label, tone = "bg-primary", mark, className }: { share: number; label: string; tone?: string; mark?: number; className?: string }) {
  const width = Math.min(Math.max(share, 0), 1) * 100;
  return (
    <div className="relative" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(width)}>
      <div className={cn("h-1 overflow-hidden rounded-full bg-muted", className)}>
        <div className={cn("h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none", tone)} style={{ width: `${width}%` }} />
      </div>
      {mark == null ? null : <span className="absolute -inset-y-1 w-0.5 rounded-full bg-foreground" style={{ left: `calc(${Math.min(mark, 1) * 100}% - 1px)` }} aria-hidden />}
    </div>
  );
}

/** Doanh thu tháng so với KPI: tháng của ngày cuối kỳ đang lọc. */
function MonthGoal({ report, money, className }: { report: Report | null; money: (idr: number) => string; className?: string }) {
  const t = useTranslations("reports");
  const locale = useLocale();
  if (!report) return <div className="surface p-4"><Bone className="h-16 w-full" /></div>;
  const { asOf, revenue } = report.month;
  if (revenue == null) return null; // DB lỗi: đã báo ở đầu trang
  const target = targetsOf(report.kpis ?? [], monthOf(asOf)).revenue ?? null;
  const p = monthProgress(revenue, target, asOf);
  const pct = (v: number) => formatPct(v, locale);
  // Làm tròn xuống: chưa đủ thì không hiện 100%.
  const share = p.share == null ? null : kpiResult("revenue", revenue, target!).share;
  const gap = target == null ? null : p.forecast / target - 1;
  const [year, month, day] = asOf.split("-");
  const title = `${t("goal.title")} ${Number(month)}/${year}`;
  const tiles = [
    ...(p.missing == null ? [] : [
      { label: t("goal.missing"), value: money(p.missing), hint: t("goal.daysLeft", { n: p.left }) },
      { label: t("goal.perDay"), value: p.perDay == null ? "—" : money(Math.ceil(p.perDay)), hint: null },
    ]),
    { label: t("goal.forecast"), value: money(Math.round(p.forecast)), hint: gap == null ? null : (
      <span className={cn("font-medium", gap >= 0 ? "text-success" : "text-destructive")}>{t(gap >= 0 ? "goal.above" : "goal.below", { pct: pct(Math.abs(gap)) })}</span>
    ) },
  ];
  return (
    <section className="surface @container" aria-label={title}>
      <div className={cn(className, "grid gap-4 p-4 @min-[840px]:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] @min-[840px]:gap-6 compact:p-3")}>
        <div className="flex flex-col justify-center gap-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-sm font-semibold">{title}</h3>
            {share == null ? <span className="text-xs text-muted-foreground">{t("goal.unset")}</span>
              : <span className={cn("text-xl font-semibold tabular-nums", share >= 1 ? "text-success" : "text-primary")}>{pct(share)}</span>}
          </div>
          {share == null ? null : <Bar share={share} mark={p.time} className="h-2" tone={share >= 1 ? "bg-success" : "bg-primary"} label={title} />}
          <div className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground tabular-nums">
            <span><span className="font-medium text-foreground">{money(revenue)}</span>{target == null ? null : ` / ${money(target)}`}</span>
            <span>{t("goal.time", { date: `${day}/${month}`, pct: pct(p.time) })}</span>
          </div>
        </div>
        <dl className={cn("grid gap-3", tiles.length > 1 && "grid-cols-2 @min-[560px]:grid-cols-3")}>
          {tiles.map((x) => (
            <div key={x.label} className="flex min-w-0 flex-col gap-1 border-s border-border ps-4 compact:ps-3">
              <dt className="text-xs text-muted-foreground">{x.label}</dt>
              <dd className="text-lg font-semibold tabular-nums">{x.value}</dd>
              {x.hint ? <dd className="text-xs text-muted-foreground tabular-nums">{x.hint}</dd> : null}
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

const LEVELS = [
  { key: "good", bg: "bg-success", border: "border-success" },
  { key: "neutral", bg: "bg-warning", border: "border-warning" },
  { key: "bad", bg: "bg-destructive", border: "border-destructive" },
] as const;

/** Đánh giá của khách trong kỳ (link /review + Google Maps) và thẻ hoàn tiền. */
function Experience({ report, money, className }: { report: Report | null; money: (idr: number) => string; className?: string }) {
  const t = useTranslations("reports");
  const locale = useLocale();
  const reviews = report?.reviews;
  const refunds = report?.refunds;
  const num = (v: number | undefined) => (!report ? <Bone className="h-5 w-10" /> : v == null ? "—" : v.toLocaleString(locale));
  const tiles = [
    { key: "total", border: "border-primary", value: num(reviews?.total), hint: null },
    ...LEVELS.map((l) => {
      const share = reviews ? ratio(reviews[l.key], reviews.total) : null;
      return { key: l.key, border: l.border, value: num(reviews?.[l.key]), hint: share == null ? null : formatPct(share, locale) };
    }),
    { key: "refunds", border: "border-pink", value: num(refunds?.count), hint: refunds?.count ? money(refunds.amount) : null },
  ];
  return (
    <Section title={t("experience.title")}>
      <div className="surface @container p-4 compact:p-3">
        <div className={cn(className, "flex flex-col gap-4")}>
          <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            {reviews?.total ? LEVELS.map((l) => reviews[l.key] ? <span key={l.key} className={l.bg} style={{ flexGrow: reviews[l.key] }} /> : null) : null}
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-4 @min-[560px]:grid-cols-5">
            {tiles.map((x) => (
              <div key={x.key} className={cn("flex min-w-0 flex-col gap-1 border-s-2 ps-3", x.border)}>
                <dt className="text-xs text-muted-foreground">{t(`experience.${x.key}`)}</dt>
                <dd className="text-lg font-semibold tabular-nums">{x.value}</dd>
                {x.hint ? <dd className="text-xs text-muted-foreground tabular-nums">{x.hint}</dd> : null}
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Section>
  );
}
