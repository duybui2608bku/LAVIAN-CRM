"use client";

import * as React from "react";
import { Tooltip } from "antd";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDownRight, ArrowUpRight, Headset, Megaphone, TrendingUp } from "lucide-react";

import type { Report } from "@/app/(app)/reports/actions";
import { useCurrency } from "@/components/common/currency";
import { Section } from "@/components/common/section";
import { ICON_TONE, type IconTone } from "@/components/common/stat-card";
import { convertMoney, formatAdMoney, formatFromIdr, IDR_CURRENCY, type Money } from "@/lib/currency";
import { formatPct } from "@/lib/percent";
import { kpiDef, kpiResult, monthEnd, monthOf, monthProgress, targetFor, targetsOf, type KpiKey, type Stat, type Stats } from "@/lib/report-kpi";
import { addDays } from "@/lib/date-presets";
import { AD_MONEY, change, IDR_MONEY, LOWER_IS_BETTER, ratio, type Metric } from "@/lib/reports";
import { cn } from "@/lib/utils";

/** Màu bộ phận dùng chung cả trang: Telesales tím, Sales hồng, Marketing cam. `bar` = thanh tiến độ, `main` = ô chính của hàng. */
export const TEAMS = {
  tele: { name: "Telesales", tone: "primary", icon: Headset, bar: "bg-primary", main: "border-primary/25! bg-primary/10!", text: "text-primary" },
  sales: { name: "Sales", tone: "pink", icon: TrendingUp, bar: "bg-pink", main: "border-pink/25! bg-pink/10!", text: "text-pink" },
  marketing: { name: "Marketing", tone: "warning", icon: Megaphone, bar: "bg-warning", main: "border-warning/25! bg-warning/10!", text: "text-warning" },
} as const satisfies Record<string, { name: string; tone: IconTone; icon: React.ElementType; bar: string; main: string; text: string }>;
export const TEAM_KEYS = Object.keys(TEAMS) as (keyof typeof TEAMS)[];

/** Dòng phụ: `share` = tỉ lệ `stat` chia `of`, `bar` = kèm thanh; `parts` = các chỉ số con. `goals` = KPI hiện ở ô này. */
type Tile = {
  stat: Stat; main?: true; goals?: readonly KpiKey[];
  share?: { stat?: Stat; of: Stat; key: "deposits" | "bookings" | "due" | "revenue" | "closed" | "arrivals"; bar?: true };
  parts?: readonly Stat[];
};
const ROWS: Record<keyof typeof TEAMS, readonly Tile[]> = {
  tele: [
    { stat: "messages", parts: ["data"], goals: ["messages"] },
    { stat: "bookings", main: true, share: { stat: "deposits", of: "bookings", key: "deposits", bar: true }, goals: ["bookings"] },
    { stat: "newBookings", share: { of: "bookings", key: "bookings" } },
    { stat: "oldBookings", share: { of: "bookings", key: "bookings" } },
    { stat: "due", goals: ["due"] },
    { stat: "broken", parts: ["cancelled", "rescheduled"] },
    { stat: "noShows", share: { of: "due", key: "due" } },
  ],
  sales: [
    { stat: "revenue", main: true, goals: ["revenue"] },
    { stat: "collected", share: { of: "revenue", key: "revenue" }, goals: ["collected"] },
    { stat: "debt", share: { of: "revenue", key: "revenue" } },
    { stat: "avgOrder", goals: ["avgOrder"] },
    { stat: "arrivals", share: { of: "due", key: "due", bar: true }, goals: ["arrivals", "showRate"] },
    { stat: "purchases", share: { of: "arrivals", key: "closed", bar: true }, goals: ["purchases", "closeRate"] },
    { stat: "notBought", share: { of: "arrivals", key: "arrivals" } },
  ],
  marketing: [
    { stat: "spend", goals: ["spend"] },
    { stat: "costPerMessage", goals: ["costPerMessage"] },
    { stat: "costPerBooking", goals: ["costPerBooking"] },
    { stat: "costPerVisit", goals: ["costPerVisit"] },
    { stat: "costPerArrival", goals: ["costPerArrival"] },
    { stat: "arrivalRate", goals: ["arrivalRate"] },
    { stat: "adsPct", main: true, goals: ["adsPct"] },
  ],
};

const FB_STATS: ReadonlySet<Stat> = new Set(["spend", "messages", "costPerMessage", "costPerBooking", "costPerVisit", "costPerArrival", "adsPct", "arrivalRate"]);
const PCT_STATS: ReadonlySet<Stat> = new Set(["adsPct", "arrivalRate", "showRate", "closeRate"]);
const has = (set: ReadonlySet<Metric>, s: Stat) => (set as ReadonlySet<Stat>).has(s);

const Bone = ({ className }: { className?: string }) => <span className={cn("inline-block h-6 w-20 max-w-full animate-pulse rounded-md bg-muted", className)} />;

/** Tiền viết gọn 4 chữ số có nghĩa, đơn vị chữ nhỏ: "Rp 1,935 tỷ"; rê chuột thấy số đầy đủ. `flat` = cùng cỡ chữ, dùng ở dòng chữ nhỏ. */
function ShortMoney({ idr, money, flat }: { idr: number; money: Money; flat?: boolean }) {
  const locale = useLocale();
  const parts = new Intl.NumberFormat(locale, { notation: "compact", compactDisplay: "long", maximumSignificantDigits: 4 })
    .formatToParts(money.currency === "VND" ? idr * money.rate : idr);
  const unit = parts.filter((p) => p.type === "compact").map((p) => p.value).join("");
  const small = flat ? undefined : "text-[0.65em] font-medium";
  return (
    <span className="whitespace-nowrap" title={formatFromIdr(idr, money)}>
      {money.currency === "IDR" ? <span className={small}>Rp </span> : null}
      {parts.filter((p) => p.type !== "compact" && p.type !== "literal").map((p) => p.value).join("")}
      {unit ? <span className={small}> {unit}</span> : null}
      {money.currency === "VND" ? <span className={small}> ₫</span> : null}
    </span>
  );
}

/** Phần đầu trang Báo cáo: thanh mục tiêu tháng, rồi 3 hàng Telesales, Sales, Marketing, mỗi hàng 7 ô, cuối cùng là trải nghiệm khách hàng. */
export function ReportOverview({ report, cur, prev, from, to, pending }: {
  report: Report | null; cur: Stats | null; prev: Stats | null; from: string; to: string; pending: boolean;
}) {
  const t = useTranslations("reports");
  const locale = useLocale();
  const shown = useCurrency();
  const kpis = report?.kpis ?? [];

  const pct = (v: number) => formatPct(v, locale);
  const isAd = (s: Stat) => has(AD_MONEY, s);
  const isMoney = (s: Stat) => isAd(s) || has(IDR_MONEY, s);
  /** Tiền quảng cáo đổi về Rupiah (để viết gọn và so KPI); tiền lạ không có tỷ giá → null. */
  const toIdr = (s: Stat, v: number | null) => (isAd(s) ? convertMoney(v, report?.currency, IDR_CURRENCY, shown.rate) : v);
  /** Số đầy đủ. */
  const fmt = (s: Stat, v: number | null) =>
    v == null ? "—" : PCT_STATS.has(s) ? pct(v) : isAd(s) ? formatAdMoney(v, report?.currency, locale, shown)
      : isMoney(s) ? formatFromIdr(v, shown) : v.toLocaleString(locale);

  const valueOf = (s: Stat) => {
    if (!cur) return <Bone />;
    const v = cur[s];
    const error = v == null ? ((FB_STATS.has(s) ? report?.errors.fb : null) ?? report?.errors.db) : null;
    if (error) return <Tooltip title={error}><span className="text-muted-foreground">—</span></Tooltip>;
    const idr = isMoney(s) ? toIdr(s, v) : null;
    return idr == null ? fmt(s, v) : <ShortMoney idr={idr} money={shown} />;
  };

  /** Tăng, giảm so với kỳ trước. Công nợ không so: thẻ kỳ trước đã có thêm thời gian để trả. */
  const deltaOf = (s: Stat) => {
    const delta = s === "debt" ? null : change(cur?.[s] ?? null, prev?.[s] ?? null);
    if (delta == null) return null;
    const lower = has(LOWER_IS_BETTER, s) || s === "broken" || s === "notBought";
    const good = delta === 0 || s === "spend" ? null : lower ? delta < 0 : delta > 0;
    return (
      <span title={t("vsPrevious", { value: fmt(s, prev?.[s] ?? null) })}
        className={cn("inline-flex shrink-0 items-center gap-0.5 text-xs font-medium tabular-nums text-muted-foreground",
          good != null && (good ? "text-success" : "text-destructive"))}>
        {delta === 0 ? null : delta > 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
        {pct(Math.abs(delta))}
      </span>
    );
  };

  const hintOf = ({ stat, share, parts }: Tile) => {
    if (!cur) return null;
    if (parts) return parts.map((p) => `${t(`metric.${p}`)}: ${fmt(p, cur[p])}`).join(" · ");
    if (stat === "due") return t("byVisitDate");
    if (stat === "arrivalRate") return cur.newArrivals == null || cur.messages == null ? null
      : t("newArrivals", { n: fmt("newArrivals", cur.newArrivals), total: fmt("messages", cur.messages) });
    if (!share) return null;
    const of = share.stat ?? stat;
    const v = ratio(cur[of], cur[share.of]);
    return v == null ? null : t(`share.${share.key}`, { n: fmt(of, cur[of]), pct: pct(v) });
  };

  /** Mục tiêu của kỳ và mức đạt; chỉ số chưa đặt KPI → không hiện. */
  const goalOf = (key: KpiKey) => {
    if (!cur) return null;
    const target = targetFor(kpis, key, from, to);
    if (target == null) return null;
    const value = toIdr(key, cur[key]);
    const res = value == null ? null : kpiResult(key, value, target);
    const { down, unit } = kpiDef(key);
    return {
      key, share: res?.share, met: res?.met,
      node: (
        <div key={key} className="flex flex-wrap items-center justify-between gap-x-2 text-xs tabular-nums text-muted-foreground">
          <span>KPI {down ? "≤ " : ""}{unit === "money" ? <ShortMoney idr={target} money={shown} flat />
            : unit === "pct" ? `${(target * 100).toLocaleString(locale, { maximumFractionDigits: 1 })}%` : Math.ceil(target).toLocaleString(locale)}</span>
          {res && value != null ? (
            <span className={cn("font-medium", res.met ? "text-success" : "text-destructive")}>
              {res.met ? t("goal.met") : down ? t("goal.over", { pct: pct(value / target - 1) }) : t("goal.reached", { pct: pct(res.share) })}
            </span>
          ) : null}
        </div>
      ),
    };
  };

  const fade = cn("fade-load", pending && report && "is-loading");
  return (
    <>
      <MonthGoal report={report} className={fade} />
      {TEAM_KEYS.map((team) => {
        const { name, tone, icon: Icon, bar, main: mainBox, text } = TEAMS[team];
        return (
          <section key={team} className="@container flex flex-col gap-2.5" aria-label={name}>
            <h3 className="flex items-center gap-2 text-lg font-semibold">
              <span className={cn("grid size-7 place-items-center rounded-lg", ICON_TONE[tone])}><Icon className="size-4" /></span>
              {name}
            </h3>
            <div className={cn(fade, "grid grid-cols-2 gap-3 @min-[560px]:grid-cols-4 @min-[840px]:grid-cols-7 compact:gap-2")}>
              {ROWS[team].map((tile) => {
                const { stat, main, share, goals } = tile;
                const reached = (goals ?? []).flatMap((g) => goalOf(g) ?? []);
                const total = reached.find((g) => kpiDef(g.key).total);
                // Có KPI cộng dồn thì thanh theo KPI, không thì theo tỉ lệ của ô.
                const fill = total ? total.share : share?.bar && cur ? ratio(cur[share.stat ?? stat], cur[share.of]) : null;
                const hint = hintOf(tile);
                return (
                  // 7 ô trong lưới 2 hoặc 4 cột: ô chính lên đầu, rộng 2 cột cho khỏi hở ô.
                  <div key={stat} className={cn("surface flex min-w-0 flex-col gap-1.5 p-3 sm:p-4 compact:gap-1 compact:p-3", main && cn(mainBox, "@max-[840px]:order-first @max-[840px]:col-span-2"))}>
                    <div className="flex items-start justify-between gap-1.5">
                      <span className={cn("min-w-0 text-sm font-medium", main && text)}>{t(`metric.${stat}`)}</span>
                      {deltaOf(stat)}
                    </div>
                    <div className={cn("text-3xl font-semibold tracking-tight tabular-nums", main && text)}>{valueOf(stat)}</div>
                    <div className="mt-auto flex flex-col gap-1">
                      {fill == null ? null : <Bar share={fill} tone={bar} label={t(`metric.${stat}`)} />}
                      {hint ? <p className="text-xs text-muted-foreground tabular-nums">{hint}</p> : null}
                      {reached.map((g) => g.node)}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      <Experience report={report} className={fade} />
    </>
  );
}

/** Thanh tiến độ; `mark` = vạch thời gian đã qua. */
function Bar({ share, label, tone, mark, className }: { share: number; label: string; tone: string; mark?: number; className?: string }) {
  const width = Math.min(Math.max(share, 0), 1) * 100;
  return (
    <div className="relative" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(width)}>
      <div className={cn("h-1 overflow-hidden rounded-full bg-foreground/10", className)}>
        <div className={cn("h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none", tone)} style={{ width: `${width}%` }} />
      </div>
      {mark == null ? null : <span className="absolute -inset-y-1 w-0.5 rounded-full bg-foreground" style={{ left: `calc(${Math.min(mark, 1) * 100}% - 1px)` }} aria-hidden />}
    </div>
  );
}

/** Doanh thu tháng so với KPI: tháng của ngày cuối kỳ đang lọc. */
function MonthGoal({ report, className }: { report: Report | null; className?: string }) {
  const t = useTranslations("reports");
  const locale = useLocale();
  const shown = useCurrency();
  if (!report) return <div className="surface p-4"><Bone className="h-16 w-full" /></div>;
  const { asOf, revenue } = report.month;
  if (revenue == null) return null; // DB lỗi: đã báo ở đầu trang
  const target = targetsOf(report.kpis ?? [], monthOf(asOf)).revenue ?? null;
  const p = monthProgress(revenue, target, asOf);
  const pct = (v: number) => formatPct(v, locale);
  // Làm tròn xuống: chưa đủ thì không hiện 100%.
  const share = target == null ? null : kpiResult("revenue", revenue, target).share;
  const gap = target == null ? null : p.forecast / target - 1;
  const [year, month] = asOf.split("-");
  const title = `${t("goal.title")} ${Number(month)}/${year}`;
  const ddmm = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
  const next = addDays(asOf, 1);
  const end = monthEnd(asOf);
  const tiles = [
    ...(p.missing == null ? [] : [
      { label: t("goal.missing"), value: <ShortMoney idr={p.missing} money={shown} />, hint: t("goal.daysLeft", { n: p.left }) },
      { label: t("goal.perDay"), value: p.perDay == null ? "—" : <ShortMoney idr={p.perDay} money={shown} />,
        hint: !p.left ? null : next === end ? ddmm(end) : `${ddmm(next)} – ${ddmm(end)}` },
    ]),
    { label: t("goal.forecast"), value: <ShortMoney idr={p.forecast} money={shown} />, hint: gap == null ? null : (
      <span className={cn("font-medium", gap >= 0 ? "text-success" : "text-destructive")}>{t(gap >= 0 ? "goal.above" : "goal.below", { pct: pct(Math.abs(gap)) })}</span>
    ) },
  ];
  return (
    <section className="surface @container border-primary/20! bg-linear-to-r from-primary/10 to-card to-50%" aria-label={title}>
      <div className={cn(className, "grid gap-4 p-4 @min-[840px]:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] @min-[840px]:gap-6 compact:p-3")}>
        <div className="flex flex-col justify-center gap-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-sm font-semibold">{title}</h3>
            {share == null ? <span className="text-xs text-muted-foreground">{t("goal.unset")}</span>
              : <span className={cn("text-xl font-semibold tabular-nums", share >= 1 ? "text-success" : "text-primary")}>{pct(share)}</span>}
          </div>
          {share == null ? null : <Bar share={share} mark={p.time} className="h-2" tone={share >= 1 ? "bg-success" : "bg-primary"} label={title} />}
          <div className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground tabular-nums">
            <span><span className="font-medium text-foreground"><ShortMoney idr={revenue} money={shown} flat /></span>{target == null ? null : <> / <ShortMoney idr={target} money={shown} flat /></>}</span>
            <span>{t("goal.time", { date: ddmm(asOf), pct: pct(p.time) })}</span>
          </div>
        </div>
        <dl className={cn("grid gap-3", tiles.length > 1 && "grid-cols-2 @min-[560px]:grid-cols-3")}>
          {tiles.map((x) => (
            <div key={x.label} className="flex min-w-0 flex-col gap-1 border-s border-border ps-4 compact:ps-3">
              <dt className="text-xs text-muted-foreground">{x.label}</dt>
              <dd className="text-xl font-semibold tabular-nums">{x.value}</dd>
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
function Experience({ report, className }: { report: Report | null; className?: string }) {
  const t = useTranslations("reports");
  const locale = useLocale();
  const shown = useCurrency();
  const reviews = report?.reviews;
  const refunds = report?.refunds;
  const num = (v: number | undefined) => (!report ? <Bone className="h-5 w-10" /> : v == null ? "—" : v.toLocaleString(locale));
  const shares = LEVELS.map((l) => (reviews?.total ? formatPct(reviews[l.key] / reviews.total, locale) : null));
  const tiles = [
    { key: "total", border: "border-primary", value: num(reviews?.total), hint: null },
    ...LEVELS.map((l, i) => ({ key: l.key, border: l.border, value: num(reviews?.[l.key]), hint: shares[i] })),
    { key: "refunds", border: "border-pink", value: num(refunds?.count), hint: refunds?.count ? <ShortMoney idr={refunds.amount} money={shown} flat /> : null },
  ];
  return (
    <Section title={<span className="text-lg">{t("experience.title")}</span>} extra={reviews?.total ? (
      <span className="text-xs text-muted-foreground tabular-nums">{LEVELS.map((l, i) => `${shares[i]} ${t(`experience.${l.key}`).toLocaleLowerCase(locale)}`).join(" · ")}</span>
    ) : null}>
      <div className="surface @container p-4 compact:p-3">
        <div className={cn(className, "flex flex-col gap-4")}>
          <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            {reviews?.total ? LEVELS.map((l) => reviews[l.key] ? <span key={l.key} className={l.bg} style={{ flexGrow: reviews[l.key] }} /> : null) : null}
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-4 @min-[560px]:grid-cols-5">
            {tiles.map((x) => (
              <div key={x.key} className={cn("flex min-w-0 flex-col gap-1 border-s-2 ps-3", x.border)}>
                <dt className="text-xs text-muted-foreground">{t(`experience.${x.key}`)}</dt>
                <dd className="text-xl font-semibold tabular-nums">{x.value}</dd>
                {x.hint ? <dd className="text-xs text-muted-foreground tabular-nums">{x.hint}</dd> : null}
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Section>
  );
}
